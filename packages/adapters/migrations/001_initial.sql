CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

CREATE TABLE businesses (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  time_zone text NOT NULL,
  currency text NOT NULL,
  slot_interval_minutes integer NOT NULL CHECK (slot_interval_minutes > 0),
  booking_horizon_days integer NOT NULL CHECK (booking_horizon_days > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id)
);

CREATE TABLE service_categories (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  name text NOT NULL,
  UNIQUE (id, business_id)
);

CREATE TABLE services (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  category_id uuid,
  name text NOT NULL,
  default_price numeric(19, 4) NOT NULL CHECK (default_price >= 0),
  default_duration_seconds integer NOT NULL CHECK (default_duration_seconds > 0),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (id, business_id),
  FOREIGN KEY (category_id, business_id) REFERENCES service_categories (id, business_id)
);

CREATE TABLE workers (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  display_name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (id, business_id)
);

CREATE TABLE worker_services (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  worker_id uuid NOT NULL,
  service_id uuid NOT NULL,
  price_override numeric(19, 4) CHECK (price_override IS NULL OR price_override >= 0),
  duration_override_seconds integer CHECK (duration_override_seconds IS NULL OR duration_override_seconds > 0),
  UNIQUE (worker_id, service_id),
  FOREIGN KEY (worker_id, business_id) REFERENCES workers (id, business_id),
  FOREIGN KEY (service_id, business_id) REFERENCES services (id, business_id)
);

CREATE TABLE working_hours (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  worker_id uuid NOT NULL,
  weekday integer NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_local time NOT NULL,
  end_local time NOT NULL,
  is_break boolean NOT NULL DEFAULT false,
  CHECK (start_local < end_local),
  FOREIGN KEY (worker_id, business_id) REFERENCES workers (id, business_id)
);

CREATE TABLE schedule_exceptions (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  worker_id uuid NOT NULL,
  local_date date NOT NULL,
  is_disruption boolean NOT NULL DEFAULT false,
  UNIQUE (id, business_id),
  UNIQUE (worker_id, local_date),
  FOREIGN KEY (worker_id, business_id) REFERENCES workers (id, business_id)
);

CREATE TABLE schedule_exception_hours (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  exception_id uuid NOT NULL,
  start_local time NOT NULL,
  end_local time NOT NULL,
  is_break boolean NOT NULL DEFAULT false,
  CHECK (start_local < end_local),
  FOREIGN KEY (exception_id, business_id) REFERENCES schedule_exceptions (id, business_id)
);

CREATE TABLE business_closures (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  is_disruption boolean NOT NULL DEFAULT false,
  CHECK (start_at < end_at)
);

CREATE TABLE user_identities (
  id uuid PRIMARY KEY,
  login text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE customers (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  name text NOT NULL,
  contact text NOT NULL,
  user_identity_id uuid REFERENCES user_identities (id),
  UNIQUE (id, business_id)
);

CREATE TABLE staff_access (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  user_identity_id uuid NOT NULL REFERENCES user_identities (id),
  role text NOT NULL CHECK (role IN ('owner', 'staff')),
  appointment_scope text NOT NULL CHECK (appointment_scope IN ('business', 'own_worker')),
  worker_id uuid,
  revoked_at timestamptz,
  UNIQUE (business_id, user_identity_id),
  FOREIGN KEY (worker_id, business_id) REFERENCES workers (id, business_id)
);

CREATE TABLE appointments (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  customer_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('online', 'phone', 'walk_in', 'other')),
  status text NOT NULL CHECK (status IN ('confirmed', 'cancelled', 'completed', 'no_show', 'unserved')),
  unserved_reason text,
  current_revision_id uuid,
  created_at timestamptz NOT NULL,
  CHECK (
    (status = 'unserved' AND unserved_reason IS NOT NULL)
    OR (status <> 'unserved' AND unserved_reason IS NULL)
  ),
  UNIQUE (id, business_id),
  FOREIGN KEY (customer_id, business_id) REFERENCES customers (id, business_id)
);

CREATE TABLE appointment_revisions (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  appointment_id uuid NOT NULL,
  revision_number integer NOT NULL CHECK (revision_number > 0),
  worker_id uuid NOT NULL,
  scheduled_start timestamptz NOT NULL,
  currency text NOT NULL,
  UNIQUE (id, business_id),
  UNIQUE (appointment_id, revision_number),
  FOREIGN KEY (appointment_id, business_id) REFERENCES appointments (id, business_id) ON DELETE RESTRICT,
  FOREIGN KEY (worker_id, business_id) REFERENCES workers (id, business_id)
);

ALTER TABLE appointments
  ADD CONSTRAINT appointments_current_revision_fk
  FOREIGN KEY (current_revision_id, business_id)
  REFERENCES appointment_revisions (id, business_id);

CREATE TABLE appointment_services (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES businesses (id),
  revision_id uuid NOT NULL,
  service_id uuid NOT NULL,
  position integer NOT NULL CHECK (position > 0),
  agreed_price numeric(19, 4) NOT NULL CHECK (agreed_price >= 0),
  agreed_duration_seconds integer NOT NULL CHECK (agreed_duration_seconds > 0),
  UNIQUE (revision_id, position),
  UNIQUE (revision_id, service_id),
  FOREIGN KEY (revision_id, business_id) REFERENCES appointment_revisions (id, business_id) ON DELETE RESTRICT,
  FOREIGN KEY (service_id, business_id) REFERENCES services (id, business_id)
);

CREATE TABLE appointment_occupancy (
  appointment_id uuid PRIMARY KEY,
  business_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  slot tstzrange NOT NULL,
  CHECK (NOT isempty(slot)),
  CHECK (lower_inc(slot) AND NOT upper_inc(slot)),
  FOREIGN KEY (appointment_id, business_id) REFERENCES appointments (id, business_id) ON DELETE RESTRICT,
  FOREIGN KEY (worker_id, business_id) REFERENCES workers (id, business_id),
  EXCLUDE USING gist (worker_id WITH =, slot WITH &&)
);

CREATE TABLE appointment_access (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL,
  appointment_id uuid NOT NULL,
  secret_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (appointment_id, business_id) REFERENCES appointments (id, business_id) ON DELETE RESTRICT
);

CREATE TABLE command_idempotency (
  business_id uuid NOT NULL REFERENCES businesses (id),
  idempotency_key text NOT NULL,
  command text NOT NULL CHECK (command IN ('book', 'amend', 'cancel')),
  appointment_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, idempotency_key),
  FOREIGN KEY (appointment_id, business_id) REFERENCES appointments (id, business_id)
);
