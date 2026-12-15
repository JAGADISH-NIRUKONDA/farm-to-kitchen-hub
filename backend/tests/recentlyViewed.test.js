const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const {
  listRecentlyViewed,
  trackRecentlyViewed,
  clearRecentlyViewed,
} = require('../src/controllers/recentlyViewedController');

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

describe('Recently Viewed Products (recentlyViewedController)', () => {
  beforeEach(() => {
    db.query = async (sql) => {
      if (sql.includes('FROM recently_viewed_products rv')) {
        return {
          rows: [
            {
              id: 5,
              name_en: 'Tomatoes',
              category: 'Vegetables',
              price_per_kg: 30,
              available_kg: 50,
              min_order_kg: 5,
              farmer_name: 'Suresh',
            },
          ],
        };
      }
      return { rows: [] };
    };
  });

  it('1. lists recently viewed products for authenticated kitchen', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await listRecentlyViewed(req, res, () => {});
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].name_en, 'Tomatoes');
  });

  it('2. tracks view, rejects invalid produce_id, and clears history', async () => {
    const reqTrack = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5 } };
    const resTrack = createMockRes();
    await trackRecentlyViewed(reqTrack, resTrack, () => {});
    assert.equal(resTrack.statusCode, 201);

    const reqBad = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 0 } };
    const resBad = createMockRes();
    await trackRecentlyViewed(reqBad, resBad, () => {});
    assert.equal(resBad.statusCode, 400);

    const reqClear = { user: { user_id: 10, role: 'kitchen' } };
    const resClear = createMockRes();
    await clearRecentlyViewed(reqClear, resClear, () => {});
    assert.equal(resClear.statusCode, 200);
  });
});
