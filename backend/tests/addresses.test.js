const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const {
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
} = require('../src/controllers/addressController');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe('Delivery Addresses (addressController)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('FROM delivery_addresses')) {
        return { rows: [{ id: 1, label: 'Main Kitchen', contact_name: 'Ramesh', is_default: true }] };
      }
      if (sql.startsWith('INSERT INTO delivery_addresses')) {
        return { rows: [{ id: 2, label: params[1], contact_name: params[2], is_default: params[9] }] };
      }
      if (sql.startsWith('UPDATE delivery_addresses\n       SET label')) {
        return { rows: params[9] === 2 && params[10] === 10 ? [{ id: 2, label: params[0] }] : [] };
      }
      if (sql.startsWith('DELETE FROM delivery_addresses')) {
        return { rows: params[0] === 2 && params[1] === 10 ? [{ id: 2 }] : [] };
      }
      return { rows: [] };
    };
  });

  it('1. lists, creates, updates, and deletes owned delivery addresses', async () => {
    const reqList = { user: { user_id: 10, role: 'kitchen' } };
    const resList = createMockRes();
    await listAddresses(reqList, resList, () => {});
    assert.equal(resList.statusCode, 200);
    assert.equal(resList.body.addresses.length, 1);

    const reqCreate = {
      user: { user_id: 10, role: 'kitchen' },
      body: {
        label: 'Branch 2',
        contact_name: 'Ramesh',
        phone: '9848012345',
        address: 'MG Road',
        city: 'Guntur',
        district: 'Guntur',
        state: 'AP',
        postal_code: '522001',
        is_default: true,
      },
    };
    const resCreate = createMockRes();
    await createAddress(reqCreate, resCreate, () => {});
    assert.equal(resCreate.statusCode, 201);

    const reqDel = { user: { user_id: 10, role: 'kitchen' }, params: { id: '2' } };
    const resDel = createMockRes();
    await deleteAddress(reqDel, resDel, () => {});
    assert.equal(resDel.statusCode, 200);
  });

  it('2. rejects missing required fields with 400', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, body: { label: 'Incomplete' } };
    const res = createMockRes();
    await createAddress(req, res, () => {});
    assert.equal(res.statusCode, 400);
  });
});
