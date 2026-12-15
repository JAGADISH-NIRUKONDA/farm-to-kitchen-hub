const db = require('../config/db');
const { syncDriverAvailability } = require('../services/driverAvailability');
const { buildInvoicePdf } = require('../utils/invoicePdf');

const ORDER_STAGES = ['Pending', 'Harvested', 'Quality Checked', 'In Transit', 'Delivered'];

async function hydrateOrders(whereClause = '', params = []) {
  const ordersRes = await db.query(
    `SELECT o.*,
            k.full_name AS kitchen_name,
            k.business_name AS kitchen_business,
            k.village_or_area AS kitchen_area,
            k.address AS kitchen_address,
            k.phone AS kitchen_phone,
            k.gstin AS kitchen_gstin,
            d.full_name AS driver_name,
            d.phone AS driver_phone,
            del.route_name,
            del.id AS delivery_id,
            del.pickup_status,
            del.pickup_status_updated_at,
            del.crate_code,
            del.cold_chain_temp_c,
            del.expected_weight_kg,
            del.actual_pickup_weight_kg,
            del.pickup_verified,
            del.pickup_verified_at,
            del.dropoff_verified,
            del.dropoff_photo_ref,
            del.dropoff_verified_at
     FROM orders o
     JOIN users k ON o.kitchen_id = k.user_id
     LEFT JOIN users d ON o.driver_id = d.user_id
     LEFT JOIN deliveries del ON del.order_id = o.id
     ${whereClause}
     ORDER BY o.created_at DESC, o.id DESC`,
    params
  );

  if (ordersRes.rows.length === 0) return [];

  const orderIds = ordersRes.rows.map((r) => r.id);

  const itemsRes = await db.query(
    `SELECT oi.*,
            u.full_name AS farmer_name,
            u.name_te AS farmer_name_te,
            u.village_or_area AS farmer_village,
            u.village_te AS farmer_village_te,
            u.phone AS farmer_phone
     FROM order_items oi
     JOIN users u ON oi.farmer_id = u.user_id
     WHERE oi.order_id = ANY($1::int[])
     ORDER BY oi.id ASC`,
    [orderIds]
  );

  const payoutsRes = await db.query(
    `SELECT p.*, u.full_name AS farmer_name, u.name_te AS farmer_name_te, u.village_or_area AS farmer_village
     FROM payouts p
     JOIN users u ON p.farmer_id = u.user_id
     WHERE p.order_id = ANY($1::int[])
     ORDER BY p.id ASC`,
    [orderIds]
  );

  const itemsByOrder = new Map();
  for (const row of itemsRes.rows) {
    if (!itemsByOrder.has(row.order_id)) itemsByOrder.set(row.order_id, []);
    itemsByOrder.get(row.order_id).push({
      id: row.id,
      order_id: row.order_id,
      produce_id: row.produce_id,
      farmer_id: row.farmer_id,
      farmer_name: row.farmer_name,
      farmer_name_te: row.farmer_name_te,
      farmer_village: row.farmer_village,
      farmer_village_te: row.farmer_village_te,
      farmer_phone: row.farmer_phone,
      crop_name_en: row.crop_name_en,
      crop_name_te: row.crop_name_te,
      quantity_kg: Number(row.quantity_kg),
      weighed_kg: row.weighed_kg ? Number(row.weighed_kg) : null,
      unit_price_inr: Number(row.unit_price_inr),
      mandi_price_inr: Number(row.mandi_price_inr),
      line_total_inr: Number(row.line_total_inr),
      farmer_ready: row.farmer_ready,
    });
  }

  const payoutsByOrder = new Map();
  for (const row of payoutsRes.rows) {
    if (!payoutsByOrder.has(row.order_id)) payoutsByOrder.set(row.order_id, []);
    payoutsByOrder.get(row.order_id).push({
      id: row.id,
      order_id: row.order_id,
      farmer_id: row.farmer_id,
      farmer_name: row.farmer_name,
      farmer_name_te: row.farmer_name_te,
      farmer_village: row.farmer_village,
      amount_inr: Number(row.amount_inr),
      platform_fee_inr: Number(row.platform_fee_inr),
      net_payout_inr: Number(row.net_payout_inr),
      upi_id: row.upi_id,
      upi_ref: row.upi_ref,
      status: row.status,
      settled_at: row.settled_at,
    });
  }

  return ordersRes.rows.map((o) => ({
    id: o.id,
    order_code: o.order_code,
    kitchen_id: o.kitchen_id,
    kitchen_name: o.kitchen_name,
    kitchen_business: o.kitchen_business,
    kitchen_area: o.kitchen_area,
    kitchen_address: o.kitchen_address,
    kitchen_phone: o.kitchen_phone,
    kitchen_gstin: o.kitchen_gstin,
    driver_id: o.driver_id,
    driver_name: o.driver_name,
    driver_phone: o.driver_phone,
    delivery_slot: o.delivery_slot,
    delivery_date: o.delivery_date,
    status: o.status,
    subtotal_inr: Number(o.subtotal_inr),
    gst_inr: Number(o.gst_inr),
    delivery_fee_inr: Number(o.delivery_fee_inr),
    total_inr: Number(o.total_inr),
    mandi_savings_inr: Number(o.mandi_savings_inr),
    total_weight_kg: Number(o.total_weight_kg),
    farmer_ready: o.farmer_ready,
    notes: o.notes,
    created_at: o.created_at,
    updated_at: o.updated_at,
    delivery: o.crate_code
      ? {
          delivery_id: o.delivery_id,
          pickup_status: o.pickup_status || (o.driver_id ? 'ASSIGNED' : null),
          pickup_status_updated_at: o.pickup_status_updated_at,
          route_name: o.route_name,
          crate_code: o.crate_code,
          cold_chain_temp_c: Number(o.cold_chain_temp_c),
          expected_weight_kg: Number(o.expected_weight_kg),
          actual_pickup_weight_kg: o.actual_pickup_weight_kg ? Number(o.actual_pickup_weight_kg) : null,
          pickup_verified: o.pickup_verified,
          pickup_verified_at: o.pickup_verified_at,
          dropoff_verified: o.dropoff_verified,
          dropoff_photo_ref: o.dropoff_photo_ref,
          dropoff_verified_at: o.dropoff_verified_at,
        }
      : null,
    items: itemsByOrder.get(o.id) || [],
    payouts: payoutsByOrder.get(o.id) || [],
  }));
}

async function createOrder(req, res, next) {
  const { items, deliverySlot = '6:00 AM - 9:00 AM', deliveryDate, notes } = req.body;
  const kitchenId = req.user.user_id || req.user.id;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty. Please add at least one produce item.' });
  }

  const requestedMap = new Map();
  for (const item of items) {
    const pid = parseInt(item.produceId, 10);
    const qty = Number(item.quantityKg);
    if (!pid || Number.isNaN(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Each cart item must have a valid produceId and positive quantityKg.' });
    }
    requestedMap.set(pid, (requestedMap.get(pid) || 0) + qty);
  }

  const produceIds = Array.from(requestedMap.keys()).sort((a, b) => a - b);
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const lockSql = `
      SELECT p.*, u.upi_id, u.village_or_area
      FROM produce_listings p
      JOIN users u ON p.farmer_id = u.user_id
      WHERE p.id = ANY($1::int[])
      ORDER BY p.id ASC
      FOR UPDATE OF p
    `;
    const lockedRes = await client.query(lockSql, [produceIds]);

    if (lockedRes.rows.length !== produceIds.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'One or more selected produce items no longer exist.' });
    }

    const listingById = new Map(lockedRes.rows.map((r) => [r.id, r]));

    let subtotalInr = 0;
    let mandiSavingsInr = 0;
    let totalWeightKg = 0;
    const farmerTotals = new Map();
    const villages = new Set();
    const preparedItems = [];

    for (const pid of produceIds) {
      const listing = listingById.get(pid);
      const reqQty = requestedMap.get(pid);
      const available = Number(listing.available_kg);

      if (listing.status !== 'active' || available < reqQty) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: `Insufficient harvest stock for ${listing.name_en}: requested ${reqQty} kg, only ${available} kg available.`,
        });
      }

      const remaining = Number((available - reqQty).toFixed(2));
      const nextStatus = remaining <= 0 ? 'sold_out' : 'active';

      await client.query(
        `UPDATE produce_listings
         SET available_kg = $1, status = $2
         WHERE id = $3`,
        [remaining, nextStatus, pid]
      );

      const unitPrice = Number(listing.price_per_kg);
      const mandiPrice = Number(listing.mandi_price_per_kg);
      const lineTotal = Number((unitPrice * reqQty).toFixed(2));
      const lineSavings = Number((Math.max(0, mandiPrice - unitPrice) * reqQty).toFixed(2));

      subtotalInr += lineTotal;
      mandiSavingsInr += lineSavings;
      totalWeightKg += reqQty;
      villages.add(listing.village_or_area);

      if (!farmerTotals.has(listing.farmer_id)) {
        farmerTotals.set(listing.farmer_id, {
          amount: 0,
          upi_id: listing.upi_id || `farmer${listing.farmer_id}@okicici`,
        });
      }
      farmerTotals.get(listing.farmer_id).amount += lineTotal;

      preparedItems.push({
        produce_id: pid,
        farmer_id: listing.farmer_id,
        crop_name_en: listing.name_en,
        crop_name_te: listing.name_te,
        quantity_kg: reqQty,
        unit_price_inr: unitPrice,
        mandi_price_inr: mandiPrice,
        line_total_inr: lineTotal,
      });
    }

    const deliveryFeeInr = subtotalInr >= 2500 ? 0 : 49;
    const gstInr = Number((deliveryFeeInr * 0.05).toFixed(2));
    const totalInr = Number((subtotalInr + deliveryFeeInr + gstInr).toFixed(2));

    // Delivery assignment is an explicit, verified admin action; never auto-assign a driver here.
    const driverId = null;

    const kitchenRes = await client.query(
      `SELECT business_name, village_or_area FROM users WHERE user_id = $1`,
      [kitchenId]
    );
    const kitchenLabel = kitchenRes.rows[0]?.business_name || kitchenRes.rows[0]?.village_or_area || 'Kitchen';

    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `FK-2026-${randomNum}`;

    const orderInsert = await client.query(
      `INSERT INTO orders (
        order_code, kitchen_id, driver_id, delivery_slot, delivery_date, status,
        subtotal_inr, gst_inr, delivery_fee_inr, total_inr, mandi_savings_inr, total_weight_kg, notes
      )
      VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), 'Pending', $6, $7, $8, $9, $10, $11, $12)
      RETURNING id`,
      [
        orderCode,
        kitchenId,
        driverId,
        deliverySlot,
        deliveryDate || null,
        Number(subtotalInr.toFixed(2)),
        gstInr,
        deliveryFeeInr,
        totalInr,
        Number(mandiSavingsInr.toFixed(2)),
        Number(totalWeightKg.toFixed(2)),
        notes || null,
      ]
    );

    const orderId = orderInsert.rows[0].id;

    for (const item of preparedItems) {
      await client.query(
        `INSERT INTO order_items (
          order_id, produce_id, farmer_id, crop_name_en, crop_name_te,
          quantity_kg, unit_price_inr, mandi_price_inr, line_total_inr
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          orderId,
          item.produce_id,
          item.farmer_id,
          item.crop_name_en,
          item.crop_name_te,
          item.quantity_kg,
          item.unit_price_inr,
          item.mandi_price_inr,
          item.line_total_inr,
        ]
      );
    }

    const villageLabel = Array.from(villages).slice(0, 2).join(' & ');
    const routeName = `${villageLabel} → ${kitchenLabel}`;
    const crateCode = `CRT-${String(orderId).padStart(3, '0')}-${randomNum.toString().slice(-2)}`;

    await client.query(
      `INSERT INTO deliveries (order_id, driver_id, route_name, crate_code, cold_chain_temp_c, expected_weight_kg)
       VALUES ($1, $2, $3, $4, 5.2, $5)`,
      [orderId, driverId, routeName, crateCode, Number(totalWeightKg.toFixed(2))]
    );

    for (const [farmerId, info] of farmerTotals.entries()) {
      const amount = Number(info.amount.toFixed(2));
      const fee = Number((amount * 0.07).toFixed(2));
      const net = Number((amount - fee).toFixed(2));
      await client.query(
        `INSERT INTO payouts (order_id, farmer_id, amount_inr, platform_fee_inr, net_payout_inr, upi_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'Pending')`,
        [orderId, farmerId, amount, fee, net, info.upi_id]
      );
    }

    await client.query('COMMIT');

    const [createdOrder] = await hydrateOrders('WHERE o.id = $1', [orderId]);
    return res.status(201).json({
      message: 'Bulk harvest order confirmed and inventory locked.',
      order: createdOrder,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function listOrders(req, res, next) {
  try {
    const { status } = req.query;
    const userId = req.user.user_id || req.user.id;
    const conditions = [];
    const params = [];

    if (req.user.role === 'kitchen') {
      params.push(userId);
      conditions.push(`o.kitchen_id = $${params.length}`);
    } else if (req.user.role === 'farmer') {
      params.push(userId);
      conditions.push(
        `EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND oi.farmer_id = $${params.length})`
      );
    } else if (req.user.role === 'driver') {
      params.push(userId);
      conditions.push(`(o.driver_id = $${params.length} OR o.driver_id IS NULL)`);
    }

    if (status && status !== 'All') {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const orders = await hydrateOrders(whereClause, params);
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const orderId = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (!ORDER_STAGES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${ORDER_STAGES.join(', ')}` });
    }

    let result;
    if (status === 'In Transit' || status === 'Delivered') {
      const client = await db.getClient();
      try {
        await client.query('BEGIN');
        result = await client.query(
          `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id`,
          [status, orderId]
        );
        if (!result.rows[0]) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'Order not found.' });
        }
        if (status === 'Delivered') {
          await client.query(
            `UPDATE deliveries SET assignment_status = 'completed' WHERE order_id = $1 AND assignment_status = 'assigned'`,
            [orderId]
          );
        }
        await syncDriverAvailability(client, orderId, status === 'In Transit');
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    } else {
      result = await db.query(
        `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id`,
        [status, orderId]
      );
      if (!result.rows[0]) {
        return res.status(404).json({ error: 'Order not found.' });
      }
    }

    const [updated] = await hydrateOrders('WHERE o.id = $1', [orderId]);
    return res.json({ order: updated });
  } catch (err) {
    return next(err);
  }
}

async function markFarmerReady(req, res, next) {
  const client = await db.getClient();
  try {
    const orderId = parseInt(req.params.id, 10);
    const farmerId = req.user.user_id || req.user.id;
    const { ready = true } = req.body;

    await client.query('BEGIN');

    const updateItems = await client.query(
      `UPDATE order_items
       SET farmer_ready = $1
       WHERE order_id = $2 AND farmer_id = $3
       RETURNING id`,
      [Boolean(ready), orderId, farmerId]
    );

    if (updateItems.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'No items found for this farmer in the specified order.' });
    }

    const checkAll = await client.query(
      `SELECT BOOL_AND(farmer_ready) AS all_ready FROM order_items WHERE order_id = $1`,
      [orderId]
    );

    const allReady = Boolean(checkAll.rows[0]?.all_ready);
    await client.query(
      `UPDATE orders
       SET farmer_ready = $1,
           status = CASE WHEN $1 = TRUE AND status = 'Pending' THEN 'Harvested' ELSE status END,
           updated_at = NOW()
       WHERE id = $2`,
      [allReady, orderId]
    );

    await client.query('COMMIT');

    const [updated] = await hydrateOrders('WHERE o.id = $1', [orderId]);
    return res.json({ order: updated });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function createOrderFromCart(req, res, next) {
  const client = await db.getClient();
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const {
      business_name,
      full_name,
      phone,
      address,
      city,
      district,
      state,
      delivery_date,
      delivery_slot = '6:00 AM - 9:00 AM',
      notes = '',
    } = req.body;

    if (
      !business_name ||
      !full_name ||
      !phone ||
      !address ||
      !city ||
      !district ||
      !state ||
      !delivery_date
    ) {
      return res.status(400).json({ error: 'All required delivery fields must be provided.' });
    }

    await client.query('BEGIN');

    const cartRes = await client.query(
      `SELECT c.produce_id, c.quantity_kg,
              p.farmer_id, p.name_en, p.name_te, p.price_per_kg, p.mandi_price_per_kg, p.status
       FROM cart_items c
       JOIN produce_listings p ON p.id = c.produce_id
       WHERE c.kitchen_id = $1`,
      [kitchenId]
    );

    if (cartRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    let subtotalInr = 0;
    let totalWeightKg = 0;
    let mandiSavingsInr = 0;

    const preparedItems = cartRes.rows.map((row) => {
      const qty = Number(row.quantity_kg);
      const unitPrice = Number(row.price_per_kg);
      const mandiPrice = Number(row.mandi_price_per_kg || unitPrice);
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      subtotalInr += lineTotal;
      totalWeightKg += qty;
      mandiSavingsInr += Math.max(0, (mandiPrice - unitPrice) * qty);
      return {
        produce_id: row.produce_id,
        farmer_id: row.farmer_id,
        crop_name_en: row.name_en,
        crop_name_te: row.name_te || row.name_en,
        quantity_kg: qty,
        unit_price_inr: unitPrice,
        mandi_price_inr: mandiPrice,
        line_total_inr: lineTotal,
      };
    });

    const totalInr = Number(subtotalInr.toFixed(2));
    const orderCode = `ORD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const orderInsert = await client.query(
      `INSERT INTO orders (
         order_code, kitchen_id, delivery_slot, delivery_date, status,
         subtotal_inr, gst_inr, delivery_fee_inr, total_inr,
         mandi_savings_inr, total_weight_kg, notes
       )
       VALUES ($1, $2, $3, $4, 'Pending', $5, 0, 0, $6, $7, $8, $9)
       RETURNING id, order_code, status, total_inr, total_weight_kg, delivery_slot, delivery_date, created_at`,
      [
        orderCode,
        kitchenId,
        delivery_slot,
        delivery_date,
        totalInr,
        totalInr,
        Number(mandiSavingsInr.toFixed(2)),
        Number(totalWeightKg.toFixed(2)),
        String(notes || '').trim(),
      ]
    );
    const order = orderInsert.rows[0];

    for (const item of preparedItems) {
      await client.query(
        `INSERT INTO order_items (
           order_id, produce_id, farmer_id, crop_name_en, crop_name_te,
           quantity_kg, unit_price_inr, mandi_price_inr, line_total_inr
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          order.id,
          item.produce_id,
          item.farmer_id,
          item.crop_name_en,
          item.crop_name_te,
          item.quantity_kg,
          item.unit_price_inr,
          item.mandi_price_inr,
          item.line_total_inr,
        ]
      );
    }

    await client.query(`DELETE FROM cart_items WHERE kitchen_id = $1`, [kitchenId]);
    await client.query('COMMIT');

    return res.status(201).json({
      message: 'Order placed successfully.',
      order,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function getKitchenOrderHistory(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const { status, search, startDate, endDate, page = '1', limit = '10' } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['o.kitchen_id = $1'];
    const params = [kitchenId];

    if (status && status !== 'All') {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }
    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      conditions.push(`o.order_code ILIKE $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conditions.push(`o.created_at >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      conditions.push(`o.created_at < ($${params.length}::date + INTERVAL '1 day')`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM orders o WHERE ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = [...params, limitNum, offset];
    const listRes = await db.query(
      `SELECT o.id, o.order_code, o.status, o.total_inr, o.total_weight_kg,
              o.delivery_slot, o.delivery_date, o.created_at,
              COUNT(oi.id)::int AS item_count
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE ${whereClause}
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return res.json({
      orders: listRes.rows,
      pagination: { page: pageNum, limit: limitNum, total },
    });
  } catch (err) {
    return next(err);
  }
}

async function getKitchenOrderDetails(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const orderRes = await db.query(
      `SELECT o.id, o.order_code, o.status, o.subtotal_inr, o.gst_inr,
              o.delivery_fee_inr, o.total_inr, o.mandi_savings_inr, o.total_weight_kg,
              o.delivery_slot, o.delivery_date, o.notes, o.created_at, o.updated_at,
              u.business_name, u.full_name, u.phone, u.address, u.city, u.district, u.state
       FROM orders o
       JOIN users u ON u.user_id = o.kitchen_id
       WHERE o.id = $1 AND o.kitchen_id = $2`,
      [orderId, kitchenId]
    );

    const order = orderRes.rows[0];
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const itemsRes = await db.query(
      `SELECT oi.id, oi.produce_id, oi.crop_name_en, oi.crop_name_te,
              oi.quantity_kg, oi.unit_price_inr, oi.line_total_inr,
              u.full_name AS farmer_name
       FROM order_items oi
       JOIN users u ON u.user_id = oi.farmer_id
       WHERE oi.order_id = $1`,
      [orderId]
    );

    return res.json({
      order,
      items: itemsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
}

async function getOrderInvoice(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const orderRes = await db.query(
      `SELECT o.id, o.order_code, o.status, o.subtotal_inr, o.gst_inr,
              o.delivery_fee_inr, o.total_inr, o.created_at,
              u.business_name, u.full_name, u.phone, u.address, u.city, u.district, u.state, u.gstin
       FROM orders o
       JOIN users u ON u.user_id = o.kitchen_id
       WHERE o.id = $1 AND o.kitchen_id = $2`,
      [orderId, kitchenId]
    );

    const order = orderRes.rows[0];
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const itemsRes = await db.query(
      `SELECT oi.crop_name_en, oi.quantity_kg, oi.unit_price_inr, oi.line_total_inr,
              u.full_name AS farmer_name
       FROM order_items oi
       JOIN users u ON u.user_id = oi.farmer_id
       WHERE oi.order_id = $1`,
      [orderId]
    );

    const pdfBuffer = buildInvoicePdf(order, itemsRes.rows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="INV-${order.order_code}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

async function reorderPreviousOrder(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const orderRes = await db.query(
      `SELECT id FROM orders WHERE id = $1 AND kitchen_id = $2`,
      [orderId, kitchenId]
    );
    if (orderRes.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const itemsRes = await db.query(
      `SELECT oi.produce_id, oi.quantity_kg, oi.crop_name_en,
              p.available_kg, p.status
       FROM order_items oi
       LEFT JOIN produce_listings p ON p.id = oi.produce_id
       WHERE oi.order_id = $1`,
      [orderId]
    );

    if (itemsRes.rows.length === 0) {
      return res.status(400).json({ error: 'Order has no items to reorder.' });
    }

    let addedCount = 0;
    const skippedItems = [];

    for (const item of itemsRes.rows) {
      const available = Number(item.available_kg || 0);
      if (item.status !== 'active' || available <= 0) {
        skippedItems.push({ name: item.crop_name_en, reason: 'Unavailable' });
        continue;
      }

      const qtyToAdd = Math.min(Number(item.quantity_kg), available);
      await db.query(
        `INSERT INTO cart_items (kitchen_id, produce_id, quantity_kg, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (kitchen_id, produce_id)
         DO UPDATE SET quantity_kg = LEAST(cart_items.quantity_kg + $3, $4), updated_at = NOW()`,
        [kitchenId, item.produce_id, qtyToAdd, available]
      );
      addedCount += 1;
    }

    if (addedCount === 0) {
      return res.status(400).json({
        error: 'None of the items in this order are currently available.',
        skipped_items: skippedItems,
      });
    }

    return res.json({
      message: `Added ${addedCount} item(s) to your cart.`,
      added_count: addedCount,
      skipped_items: skippedItems,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  hydrateOrders,
  createOrder,
  createOrderFromCart,
  listOrders,
  getKitchenOrderHistory,
  getKitchenOrderDetails,
  getOrderInvoice,
  reorderPreviousOrder,
  updateOrderStatus,
  markFarmerReady,
};
