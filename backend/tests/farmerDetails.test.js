const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { getPublicFarmerDetails } = require('../src/controllers/produceController');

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

describe('Farmer Details (getPublicFarmerDetails)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes("WHERE user_id = $1 AND role = 'farmer'")) {
        if (params[0] === 5) {
          return {
            rows: [
              {
                user_id: 5,
                full_name: 'Suresh Reddy',
                business_name: 'Reddy Organic Farms',
                village_or_area: 'Namburu',
                city: 'Guntur',
                district: 'Guntur',
                state: 'Andhra Pradesh',
                distance_km: 11,
                rating: 4.9,
                verified: true,
                created_at: '2026-12-01T00:00:00.000Z',
              },
            ],
          };
        }
        return { rows: [] };
      }
      if (sql.includes('FROM produce_listings p')) {
        return { rows: [] };
      }
      return { rows: [] };
    };
  });

  it('1. returns public farmer details without private fields', async () => {
    const req = { params: { id: '5' } };
    const res = createMockRes();
    await getPublicFarmerDetails(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.farmer.full_name, 'Suresh Reddy');
    assert.equal(res.body.farmer.password_hash, undefined);
    assert.equal(res.body.farmer.email, undefined);
    assert.equal(res.body.farmer.phone, undefined);
    assert.ok(Array.isArray(res.body.produce));
  });

  it('2. rejects invalid farmer ID with 400', async () => {
    const req = { params: { id: 'abc' } };
    const res = createMockRes();
    await getPublicFarmerDetails(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /Invalid farmer ID/i);
  });

  it('3. returns 404 when farmer is not found', async () => {
    const req = { params: { id: '999' } };
    const res = createMockRes();
    await getPublicFarmerDetails(req, res, () => {});

    assert.equal(res.statusCode, 404);
    assert.match(res.body.error, /not found/i);
  });
});
