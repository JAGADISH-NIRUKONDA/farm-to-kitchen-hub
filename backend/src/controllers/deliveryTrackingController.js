const db = require('../config/db');

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function getTracking(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (!['kitchen', 'driver', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only the order kitchen, assigned driver, or an admin may view tracking.' });
  }

  const deliveryId = positiveId(req.params.deliveryId);
  if (!deliveryId) return res.status(400).json({ error: 'A valid delivery ID is required.' });
  const userId = req.user.user_id || req.user.id;

  try {
    const deliveryResult = await db.query(
      `SELECT d.id AS delivery_id, d.order_id, d.driver_id, d.assignment_status,
              d.assigned_at, d.assigned_by, d.pickup_status, d.pickup_status_updated_at,
              d.delivery_status, d.delivery_status_updated_at, o.kitchen_id, o.order_code,
              driver.full_name AS driver_name, driver.phone AS driver_phone,
              dp.vehicle_type, dp.vehicle_registration
       FROM deliveries d
       JOIN orders o ON o.id = d.order_id
       LEFT JOIN users driver ON driver.user_id = d.driver_id AND driver.role = 'driver'
       LEFT JOIN driver_profiles dp ON dp.driver_id = d.driver_id
       WHERE d.id = $1`,
      [deliveryId]
    );
    const delivery = deliveryResult.rows[0];
    if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });

    if (req.user.role === 'kitchen' && Number(delivery.kitchen_id) !== Number(userId)) {
      return res.status(403).json({ error: 'You can only track deliveries for your own orders.' });
    }
    if (req.user.role === 'driver' && Number(delivery.driver_id) !== Number(userId)) {
      return res.status(403).json({ error: 'You can only track deliveries assigned to you.' });
    }

    const historyResult = await db.query(
      `SELECT event_name, status, occurred_at AS timestamp, notes, actor_id, actor_name, actor_role
       FROM (
         SELECT 'DELIVERY_ASSIGNED'::varchar AS event_name, 'ASSIGNED'::varchar AS status,
                d.assigned_at AS occurred_at, NULL::varchar AS notes,
                COALESCE(d.assigned_by, d.driver_id) AS actor_id, actor.full_name AS actor_name,
                actor.role AS actor_role, 1 AS source_order, d.id AS source_id
         FROM deliveries d
         LEFT JOIN users actor ON actor.user_id = COALESCE(d.assigned_by, d.driver_id)
         WHERE d.id = $1 AND d.assigned_at IS NOT NULL

         UNION ALL

         SELECT CASE h.status
                  WHEN 'ARRIVED_AT_FARM' THEN 'ARRIVED_AT_FARM'
                  WHEN 'PICKUP_IN_PROGRESS' THEN 'PICKUP_STARTED'
                  WHEN 'PICKED_UP' THEN 'PRODUCE_PICKED_UP'
                END AS event_name,
                h.status, h.created_at AS occurred_at, h.notes,
                h.changed_by AS actor_id, actor.full_name AS actor_name, actor.role AS actor_role,
                2 AS source_order, h.id AS source_id
         FROM delivery_pickup_status_history h
         LEFT JOIN users actor ON actor.user_id = h.changed_by
         WHERE h.delivery_id = $1 AND h.status <> 'ASSIGNED'

         UNION ALL

         SELECT CASE h.new_status
                  WHEN 'IN_TRANSIT' THEN 'IN_TRANSIT'
                  WHEN 'ARRIVED_AT_DESTINATION' THEN 'ARRIVED_AT_DESTINATION'
                  WHEN 'DELIVERED' THEN 'DELIVERED'
                END AS event_name,
                h.new_status AS status, h.created_at AS occurred_at, h.notes,
                h.updated_by AS actor_id, actor.full_name AS actor_name, actor.role AS actor_role,
                3 AS source_order, h.id AS source_id
         FROM delivery_status_history h
         LEFT JOIN users actor ON actor.user_id = h.updated_by
         WHERE h.delivery_id = $1 AND h.new_status <> 'PICKED_UP'
       ) timeline
       ORDER BY occurred_at ASC, source_order ASC, source_id ASC`,
      [deliveryId]
    );

    const events = historyResult.rows.map((event) => ({
      event_name: event.event_name,
      status: event.status,
      timestamp: event.timestamp,
      notes: event.notes,
      actor: event.actor_id ? {
        user_id: event.actor_id,
        full_name: event.actor_name,
        role: event.actor_role,
      } : null,
    }));
    const latestEvent = events[events.length - 1];
    const currentStatus = delivery.delivery_status || delivery.pickup_status ||
      (delivery.assignment_status === 'unassigned' ? 'UNASSIGNED' : delivery.assignment_status.toUpperCase());

    return res.json({
      success: true,
      data: {
        delivery: {
          delivery_id: delivery.delivery_id,
          order_id: delivery.order_id,
          order_code: delivery.order_code,
          current_status: currentStatus,
          assignment_status: delivery.assignment_status,
          last_updated_at: latestEvent?.timestamp || delivery.assigned_at || null,
          is_completed: currentStatus === 'DELIVERED' || delivery.assignment_status === 'completed',
        },
        driver: delivery.driver_id ? {
          user_id: delivery.driver_id,
          full_name: delivery.driver_name,
          phone: delivery.driver_phone,
          vehicle_type: delivery.vehicle_type,
          vehicle_registration: delivery.vehicle_registration,
        } : null,
        events,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getTracking };
