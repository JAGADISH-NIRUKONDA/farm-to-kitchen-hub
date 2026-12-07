-- Seed Data: Andhra Pradesh Farm-to-Kitchen Corridor (Namburu, Mangalagiri, Tenali -> Guntur)
-- Pre-seeded Demo Accounts (password for all: password123):
--   1. amaravati_kitchen (kitchen) - Hotel Amaravati Grand, Guntur
--   2. ramesh_farm       (farmer)  - Ramesh Farm, Namburu
--   3. suresh_driver     (driver)  - Suresh Logistics, AP07
--   4. jagadish_admin    (admin)   - Platform Command Center

INSERT INTO users (
    full_name, name_te, username, email, password_hash, role, phone,
    village_or_area, village_te, business_name, upi_id, gstin, address, distance_km, rating, verified
) VALUES
(
    'Hotel Amaravati Grand',
    'హోటల్ అమరావతి గ్రాండ్',
    'amaravati_kitchen',
    'kitchen@amaravatigrand.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'kitchen',
    '+91 98480 11223',
    'Lakshmipuram, Guntur',
    'లక్ష్మీపురం, గుంటూరు',
    'Hotel Amaravati Grand, Guntur',
    'amaravati.grand@okicici',
    '37AABCA1429B1Z5',
    'Main Road, Lakshmipuram, Guntur, AP 522007',
    0.0,
    4.94,
    TRUE
),
(
    'Ramesh Naidu',
    'రమేష్ నాయుడు',
    'ramesh_farm',
    'ramesh@namburufarm.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'farmer',
    '+91 94401 33445',
    'Namburu',
    'నంబూరు',
    'Ramesh Farm, Namburu',
    'ramesh.namburu@okicici',
    NULL,
    'Survey No. 114/2, Canal Road, Namburu Village, Guntur Dist, AP 522508',
    11.4,
    4.95,
    TRUE
),
(
    'Suresh Babu',
    'సురేష్ బాబు',
    'suresh_driver',
    'suresh@ap07logistics.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'driver',
    '+91 97012 44190',
    'Mangalagiri Cold Hub',
    'మంగళగిరి కోల్డ్ హబ్',
    'Suresh Logistics, AP07',
    'suresh.ap07@okaxis',
    NULL,
    'Chilled Micro-Fulfillment Hub, Autonagar, Mangalagiri, AP 522503',
    4.5,
    4.96,
    TRUE
),
(
    'Jagadish Rao',
    'జగదీష్ రావు',
    'jagadish_admin',
    'jagadish@farmkitchenhub.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'admin',
    '+91 90001 80008',
    'Guntur Command Hub',
    'గుంటూరు కమాండ్ హబ్',
    'Platform Command Center',
    'hub.settlement@okicici',
    '37AAFCF9021D1Z9',
    'Tower B, Agritech Innovation Park, Guntur-Mangalagiri Corridor, AP 522501',
    0.0,
    5.00,
    TRUE
),
(
    'Padmavathi Devi',
    'పద్మావతి దేవి',
    'padma_mangalagiri',
    'padma@mangalagirifarm.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'farmer',
    '+91 94408 77889',
    'Mangalagiri',
    'మంగళగిరి',
    'Krishna Delta Organic Greens',
    'padma.greens@ybl',
    NULL,
    'Plot 18, Nidamarru-Mangalagiri Agri Belt, AP 522503',
    8.2,
    4.91,
    TRUE
),
(
    'Venkateswara Reddy',
    'వెంకటేశ్వర రెడ్డి',
    'venkat_tenali',
    'venkat@tenalifarm.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'farmer',
    '+91 98662 90123',
    'Tenali',
    'తెనాలి',
    'Tenali Spice & Orchard FPO',
    'venkat.tenali@oksbi',
    NULL,
    'Kollipara Main Road, Tenali Rural, Guntur Dist, AP 522201',
    18.6,
    4.89,
    TRUE
),
(
    'Annapurna Hostel Mess',
    'అన్నపూర్ణ హాస్టల్ మెస్',
    'annapurna_mess',
    'mess@annapurnaguntur.in',
    '$2a$10$N9444IlBxhuxsT2npxfmRuU8w2vse/L1G1CsGlMeiBT5w4bJ5dx/G',
    'kitchen',
    '+91 98491 55678',
    'Brodipet, Guntur',
    'బ్రాడీపేట, గుంటూరు',
    'Annapurna Hostel & PG Mess, Guntur',
    'annapurna.mess@ybl',
    '37AADCA8821K1Z2',
    '4th Lane, Brodipet, Guntur, AP 522002',
    0.0,
    4.86,
    TRUE
);

-- Seed 12 Fresh Harvest Listings across all categories
INSERT INTO produce_listings (
    farmer_id, name_en, name_te, category, available_kg, initial_kg,
    price_per_kg, mandi_price_per_kg, freshness_score, harvest_date,
    harvested_at, is_organic, grade, min_order_kg, crop_icon, status
) VALUES
(
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Organic Naatu Tomatoes', 'నాటు టమాటాలు', 'Vegetables',
    240.00, 300.00, 28.00, 38.00, 99, CURRENT_DATE, NOW() - INTERVAL '45 minutes',
    TRUE, 'A+', 10, 'tomato', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'padma_mangalagiri'),
    'Tender Bhindi (Okra)', 'లేత బెండకాయలు', 'Vegetables',
    165.00, 200.00, 34.00, 46.00, 98, CURRENT_DATE, NOW() - INTERVAL '70 minutes',
    TRUE, 'A+', 5, 'okra', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'padma_mangalagiri'),
    'Fresh Palak (Spinach)', 'పాలకూర', 'Leafy Greens',
    110.00, 140.00, 24.00, 35.00, 99, CURRENT_DATE, NOW() - INTERVAL '30 minutes',
    TRUE, 'A+', 5, 'leaf', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Guntur Teja Chillies', 'గుంటూరు తేజ మిర్చి', 'Spices',
    85.00, 100.00, 145.00, 185.00, 97, CURRENT_DATE, NOW() - INTERVAL '2 hours',
    TRUE, 'A+', 5, 'chilli', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Chakkarakeli Bananas', 'చక్కెరకేళి అరటిపండ్లు', 'Fruits',
    300.00, 350.00, 42.00, 56.00, 96, CURRENT_DATE, NOW() - INTERVAL '3 hours',
    TRUE, 'A+', 10, 'banana', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Fresh Coriander (Kothimeera)', 'కొత్తిమీర', 'Leafy Greens',
    65.00, 80.00, 48.00, 68.00, 99, CURRENT_DATE, NOW() - INTERVAL '25 minutes',
    TRUE, 'A+', 5, 'leaf', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Aromatic Curry Leaves', 'కరివేపాకు', 'Leafy Greens',
    50.00, 60.00, 55.00, 75.00, 98, CURRENT_DATE, NOW() - INTERVAL '50 minutes',
    TRUE, 'A+', 5, 'sprout', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Duggirala Fresh Turmeric', 'దుగ్గిరాల పచ్చి పసుపు', 'Root Veg',
    140.00, 160.00, 78.00, 102.00, 97, CURRENT_DATE, NOW() - INTERVAL '4 hours',
    TRUE, 'A+', 5, 'root', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Namburu Red Onions', 'ఎర్ర ఉల్లిపాయలు', 'Root Veg',
    420.00, 500.00, 32.00, 44.00, 95, CURRENT_DATE, NOW() - INTERVAL '5 hours',
    FALSE, 'A', 10, 'onion', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Sweet Ooty-Seed Carrots', 'క్యారెట్', 'Root Veg',
    180.00, 200.00, 38.00, 52.00, 96, CURRENT_DATE, NOW() - INTERVAL '3 hours',
    TRUE, 'A+', 5, 'carrot', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Tenali Sweet Sapota', 'సపోటా పండ్లు', 'Fruits',
    150.00, 180.00, 46.00, 62.00, 97, CURRENT_DATE, NOW() - INTERVAL '2 hours',
    TRUE, 'A+', 10, 'fruit', 'active'
),
(
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Whole Black Pepper & Pods', 'నల్ల మిరియాలు', 'Spices',
    35.00, 40.00, 520.00, 640.00, 98, CURRENT_DATE, NOW() - INTERVAL '6 hours',
    TRUE, 'A+', 5, 'spice', 'active'
);

-- Seed 4 Realistic Orders across Pending -> Harvested -> In Transit -> Delivered
INSERT INTO orders (
    order_code, kitchen_id, driver_id, delivery_slot, delivery_date, status,
    subtotal_inr, gst_inr, delivery_fee_inr, total_inr, mandi_savings_inr, total_weight_kg, farmer_ready, notes
) VALUES
(
    'FK-2026-1041',
    (SELECT user_id FROM users WHERE username = 'amaravati_kitchen'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    '6:00 AM - 9:00 AM',
    CURRENT_DATE,
    'Pending',
    2120.00, 2.45, 49.00, 2171.45, 830.00, 80.00, FALSE,
    'Deliver to Hotel Amaravati Grand rear kitchen loading bay before 6:30 AM prep'
),
(
    'FK-2026-1042',
    (SELECT user_id FROM users WHERE username = 'amaravati_kitchen'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    '6:00 AM - 9:00 AM',
    CURRENT_DATE,
    'Harvested',
    3110.00, 0.00, 0.00, 3110.00, 1140.00, 95.00, TRUE,
    'Pack leafy greens in top chilled crate for morning banquet batch'
),
(
    'FK-2026-1043',
    (SELECT user_id FROM users WHERE username = 'annapurna_mess'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    '6:00 AM - 9:00 AM',
    CURRENT_DATE,
    'In Transit',
    4275.00, 0.00, 0.00, 4275.00, 1300.00, 65.00, TRUE,
    'Chilled crates verified at Tenali & Namburu collection point'
),
(
    'FK-2026-1038',
    (SELECT user_id FROM users WHERE username = 'amaravati_kitchen'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    '6:00 AM - 9:00 AM',
    CURRENT_DATE - INTERVAL '1 day',
    'Delivered',
    2780.00, 0.00, 0.00, 2780.00, 1010.00, 85.00, TRUE,
    'Signed by Executive Chef at Hotel Amaravati Grand'
);

-- Order Items
INSERT INTO order_items (
    order_id, produce_id, farmer_id, crop_name_en, crop_name_te,
    quantity_kg, weighed_kg, unit_price_inr, mandi_price_inr, line_total_inr, farmer_ready
) VALUES
-- Order 1041 (Pending: Ramesh Farm Namburu + Padmavathi Mangalagiri)
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1041'),
    (SELECT id FROM produce_listings WHERE name_en = 'Organic Naatu Tomatoes'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Organic Naatu Tomatoes', 'నాటు టమాటాలు', 50.00, NULL, 28.00, 38.00, 1400.00, FALSE
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1041'),
    (SELECT id FROM produce_listings WHERE name_en = 'Fresh Palak (Spinach)'),
    (SELECT user_id FROM users WHERE username = 'padma_mangalagiri'),
    'Fresh Palak (Spinach)', 'పాలకూర', 30.00, NULL, 24.00, 35.00, 720.00, FALSE
),
-- Order 1042 (Harvested: Ramesh Farm + Padmavathi)
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1042'),
    (SELECT id FROM produce_listings WHERE name_en = 'Tender Bhindi (Okra)'),
    (SELECT user_id FROM users WHERE username = 'padma_mangalagiri'),
    'Tender Bhindi (Okra)', 'లేత బెండకాయలు', 35.00, 35.20, 34.00, 46.00, 1190.00, TRUE
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1042'),
    (SELECT id FROM produce_listings WHERE name_en = 'Namburu Red Onions'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Namburu Red Onions', 'ఎర్ర ఉల్లిపాయలు', 60.00, 60.00, 32.00, 44.00, 1920.00, TRUE
),
-- Order 1043 (In Transit: Tenali)
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1043'),
    (SELECT id FROM produce_listings WHERE name_en = 'Guntur Teja Chillies'),
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Guntur Teja Chillies', 'గుంటూరు తేజ మిర్చి', 15.00, 15.10, 145.00, 185.00, 2175.00, TRUE
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1043'),
    (SELECT id FROM produce_listings WHERE name_en = 'Chakkarakeli Bananas'),
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    'Chakkarakeli Bananas', 'చక్కెరకేళి అరటిపండ్లు', 50.00, 50.20, 42.00, 56.00, 2100.00, TRUE
),
-- Order 1038 (Delivered: Ramesh Farm Namburu)
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1038'),
    (SELECT id FROM produce_listings WHERE name_en = 'Organic Naatu Tomatoes'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Organic Naatu Tomatoes', 'నాటు టమాటాలు', 45.00, 45.00, 28.00, 38.00, 1260.00, TRUE
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1038'),
    (SELECT id FROM produce_listings WHERE name_en = 'Sweet Ooty-Seed Carrots'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    'Sweet Ooty-Seed Carrots', 'క్యారెట్', 40.00, 40.00, 38.00, 52.00, 1520.00, TRUE
);

-- Deliveries for route timeline & digital weigh-in
INSERT INTO deliveries (
    order_id, driver_id, route_name, crate_code, cold_chain_temp_c,
    expected_weight_kg, actual_pickup_weight_kg, pickup_verified, pickup_verified_at,
    dropoff_verified, dropoff_photo_ref, dropoff_verified_at, driver_notes
) VALUES
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1041'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    'Namburu & Mangalagiri → Hotel Amaravati Grand, Guntur',
    'CRT-041-AP', 5.4, 80.00, NULL, FALSE, NULL, FALSE, NULL, NULL,
    'Scheduled 5:30 AM farm gate pickup in Namburu'
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1042'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    'Mangalagiri & Namburu → Hotel Amaravati Grand, Guntur',
    'CRT-042-AP', 5.1, 95.00, NULL, FALSE, NULL, FALSE, NULL, NULL,
    'Crates harvested & waiting for AP07 van weigh-in'
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1043'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    'Tenali → Annapurna Hostel Mess, Guntur',
    'CRT-043-AP', 4.9, 65.00, 65.30, TRUE, NOW() - INTERVAL '1 hour', FALSE, NULL, NULL,
    'In transit via Tenali-Guntur Highway'
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1038'),
    (SELECT user_id FROM users WHERE username = 'suresh_driver'),
    'Namburu → Hotel Amaravati Grand, Guntur',
    'CRT-038-AP', 5.0, 85.00, 85.00, TRUE, NOW() - INTERVAL '25 hours', TRUE, 'POD-IMG-1038-VERIFIED', NOW() - INTERVAL '23 hours',
    'Delivered on time at 7:15 AM'
);

-- Farmer Split Payouts (7% platform commission)
INSERT INTO payouts (
    order_id, farmer_id, amount_inr, platform_fee_inr, net_payout_inr, upi_id, upi_ref, status, settled_at
) VALUES
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1041'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    1400.00, 98.00, 1302.00, 'ramesh.namburu@okicici', NULL, 'Pending', NULL
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1041'),
    (SELECT user_id FROM users WHERE username = 'padma_mangalagiri'),
    720.00, 50.40, 669.60, 'padma.greens@ybl', NULL, 'Pending', NULL
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1042'),
    (SELECT user_id FROM users WHERE username = 'padma_mangalagiri'),
    1190.00, 83.30, 1106.70, 'padma.greens@ybl', NULL, 'Pending', NULL
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1042'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    1920.00, 134.40, 1785.60, 'ramesh.namburu@okicici', NULL, 'Pending', NULL
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1043'),
    (SELECT user_id FROM users WHERE username = 'venkat_tenali'),
    4275.00, 299.25, 3975.75, 'venkat.tenali@oksbi', NULL, 'Pending', NULL
),
(
    (SELECT id FROM orders WHERE order_code = 'FK-2026-1038'),
    (SELECT user_id FROM users WHERE username = 'ramesh_farm'),
    2780.00, 194.60, 2585.40, 'ramesh.namburu@okicici', 'UPI9928174012', 'Settled', NOW() - INTERVAL '20 hours'
);

-- Historical 7-Day Procurement Analytics for Recharts
INSERT INTO daily_metrics_history (metric_date, volume_kg, gmv_inr, zero_waste_pct, active_routes) VALUES
(CURRENT_DATE - INTERVAL '6 days', 1120.00, 46800.00, 96.80, 5),
(CURRENT_DATE - INTERVAL '5 days', 1340.00, 54200.00, 97.20, 6),
(CURRENT_DATE - INTERVAL '4 days', 1290.00, 51900.00, 97.50, 6),
(CURRENT_DATE - INTERVAL '3 days', 1580.00, 65400.00, 98.10, 7),
(CURRENT_DATE - INTERVAL '2 days', 1710.00, 71250.00, 98.30, 8),
(CURRENT_DATE - INTERVAL '1 day', 1890.00, 79600.00, 98.60, 8);
