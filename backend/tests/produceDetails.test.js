const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { getProduceDetails } = require('../src/controllers/produceController');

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

describe('Produce Details (getProduceDetails)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('WHERE p.id = $1')) {
        if (params[0] === 1) {
          return {
            rows: [
              {
                id: 1,
                farmer_id: 5,
                name_en: 'Fresh Tomatoes',
                name_te: 'టమాటా',
                category: 'Vegetables',
                unit: 'kg',
                available_kg: '120.00',
                initial_kg: '150.00',
                price_per_kg: '28.00',
                mandi_price_per_kg: '35.00',
                freshness_score: 98,
                harvest_date: '2026-12-14',
                harvested_at: '2026-12-14T06:00:00.000Z',
                is_organic: true,
                grade: 'A+',
                min_order_kg: '5.00',
                crop_icon: 'sprout',
                status: 'active',
                farmer_name: 'Suresh Reddy',
                farmer_village: 'Namburu',
                farmer_city: 'Guntur',
                farmer_district: 'Guntur',
                farmer_state: 'Andhra Pradesh',
              },
            ],
          };
        }
        return { rows: [] };
      }
      return { rows: [] };
    };
  });

  it('1. returns produce details with public farmer info', async () => {
    const req = { params: { id: '1' } };
    const res = createMockRes();
    await getProduceDetails(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.produce.name_en, 'Fresh Tomatoes');
    assert.equal(res.body.produce.price_per_kg, 28);
    assert.equal(res.body.produce.available_kg, 120);
    assert.equal(res.body.produce.farmer_name, 'Suresh Reddy');
    assert.equal(res.body.produce.password_hash, undefined);
  });

  it('2. rejects invalid produce ID with 400', async () => {
    const req = { params: { id: 'invalid' } };
    const res = createMockRes();
    await getProduceDetails(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /Invalid produce ID/i);
  });

  it('3. returns 404 when produce is not found', async () => {
    const req = { params: { id: '999' } };
    const res = createMockRes();
    await getProduceDetails(req, res, () => {});

    assert.equal(res.statusCode, 404);
    assert.match(res.body.error, /not found/i);
  });
});
