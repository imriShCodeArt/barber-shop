CREATE TABLE account_sessions (
  id uuid PRIMARY KEY,
  user_identity_id uuid NOT NULL REFERENCES user_identities (id),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE account_recovery_grants (
  id uuid PRIMARY KEY,
  user_identity_id uuid NOT NULL REFERENCES user_identities (id),
  secret_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
