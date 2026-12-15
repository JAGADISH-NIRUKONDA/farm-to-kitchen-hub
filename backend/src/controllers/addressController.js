const db = require('../config/db');

async function listAddresses(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT id, label, contact_name, phone, address, city, district, state, postal_code, is_default, created_at
       FROM delivery_addresses
       WHERE kitchen_id = $1
       ORDER BY is_default DESC, created_at DESC`,
      [kitchenId]
    );
    return res.json({ addresses: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function createAddress(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const {
      label = 'Kitchen',
      contact_name,
      phone,
      address,
      city,
      district,
      state,
      postal_code,
      is_default = false,
    } = req.body;

    if (!contact_name || !phone || !address || !city || !district || !state || !postal_code) {
      return res.status(400).json({ error: 'All address fields are required.' });
    }

    if (is_default) {
      await db.query(`UPDATE delivery_addresses SET is_default = FALSE WHERE kitchen_id = $1`, [
        kitchenId,
      ]);
    }

    const insertRes = await db.query(
      `INSERT INTO delivery_addresses (
         kitchen_id, label, contact_name, phone, address, city, district, state, postal_code, is_default
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        kitchenId,
        String(label).trim(),
        String(contact_name).trim(),
        String(phone).trim(),
        String(address).trim(),
        String(city).trim(),
        String(district).trim(),
        String(state).trim(),
        String(postal_code).trim(),
        Boolean(is_default),
      ]
    );

    return res.status(201).json({ address: insertRes.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function updateAddress(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const addressId = Number(req.params.id);
    if (!Number.isInteger(addressId) || addressId <= 0) {
      return res.status(400).json({ error: 'Invalid address ID.' });
    }

    const {
      label = 'Kitchen',
      contact_name,
      phone,
      address,
      city,
      district,
      state,
      postal_code,
      is_default = false,
    } = req.body;

    if (!contact_name || !phone || !address || !city || !district || !state || !postal_code) {
      return res.status(400).json({ error: 'All address fields are required.' });
    }

    if (is_default) {
      await db.query(`UPDATE delivery_addresses SET is_default = FALSE WHERE kitchen_id = $1`, [
        kitchenId,
      ]);
    }

    const updateRes = await db.query(
      `UPDATE delivery_addresses
       SET label = $1, contact_name = $2, phone = $3, address = $4,
           city = $5, district = $6, state = $7, postal_code = $8, is_default = $9
       WHERE id = $10 AND kitchen_id = $11
       RETURNING *`,
      [
        String(label).trim(),
        String(contact_name).trim(),
        String(phone).trim(),
        String(address).trim(),
        String(city).trim(),
        String(district).trim(),
        String(state).trim(),
        String(postal_code).trim(),
        Boolean(is_default),
        addressId,
        kitchenId,
      ]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Address not found.' });
    }

    return res.json({ address: updateRes.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function deleteAddress(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const addressId = Number(req.params.id);
    if (!Number.isInteger(addressId) || addressId <= 0) {
      return res.status(400).json({ error: 'Invalid address ID.' });
    }

    const delRes = await db.query(
      `DELETE FROM delivery_addresses WHERE id = $1 AND kitchen_id = $2 RETURNING id`,
      [addressId, kitchenId]
    );
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Address not found.' });
    }

    return res.json({ message: 'Address deleted.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
};
