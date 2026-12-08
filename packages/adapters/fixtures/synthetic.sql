-- Synthetic Example Cuts shop. No personal data.
INSERT INTO businesses (
  id, name, time_zone, currency, slot_interval_minutes, booking_horizon_days
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Example Cuts',
  'America/New_York',
  'USD',
  15,
  60
) ON CONFLICT (id) DO NOTHING;

INSERT INTO service_categories (id, business_id, name) VALUES (
  '22222222-2222-2222-2222-222222222221',
  '11111111-1111-1111-1111-111111111111',
  'Hair'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO services (
  id, business_id, category_id, name, default_price, default_duration_seconds, active
) VALUES (
  '33333333-3333-3333-3333-333333333331',
  '11111111-1111-1111-1111-111111111111',
  '22222222-2222-2222-2222-222222222221',
  'Haircut',
  30.00,
  1800,
  true
) ON CONFLICT (id) DO NOTHING;

INSERT INTO workers (id, business_id, display_name, active) VALUES (
  '44444444-4444-4444-4444-444444444441',
  '11111111-1111-1111-1111-111111111111',
  'Alex Stylist',
  true
) ON CONFLICT (id) DO NOTHING;

INSERT INTO worker_services (
  id, business_id, worker_id, service_id, price_override, duration_override_seconds
) VALUES (
  '55555555-5555-5555-5555-555555555551',
  '11111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444441',
  '33333333-3333-3333-3333-333333333331',
  NULL,
  NULL
) ON CONFLICT (id) DO NOTHING;

INSERT INTO working_hours (
  id, business_id, worker_id, weekday, start_local, end_local, is_break
) VALUES (
  '66666666-6666-6666-6666-666666666661',
  '11111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444441',
  1,
  '09:00',
  '17:00',
  false
) ON CONFLICT (id) DO NOTHING;

INSERT INTO customers (id, business_id, name, contact) VALUES (
  '77777777-7777-7777-7777-777777777771',
  '11111111-1111-1111-1111-111111111111',
  'Pat Patron',
  'pat.patron@example.test'
) ON CONFLICT (id) DO NOTHING;
