ALTER TABLE command_idempotency DROP CONSTRAINT command_idempotency_command_check;

ALTER TABLE command_idempotency
  ADD CONSTRAINT command_idempotency_command_check
  CHECK (command IN ('book', 'amend', 'cancel', 'outcome'));

CREATE UNIQUE INDEX appointment_access_one_active
  ON appointment_access (appointment_id)
  WHERE revoked_at IS NULL;
