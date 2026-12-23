/*
# Create visit_logs table (single-tenant, no auth)

1. New Tables
- `visit_logs`
- `id` (uuid, primary key)
- `path` (text, not null) — the page path visited
- `user_agent` (text, nullable) — browser user agent
- `referrer` (text, nullable) — referrer header
- `created_at` (timestamptz, default now())
2. Security
- Enable RLS on `visit_logs`.
- Policies are set in 20261223150000_admin_access_rules.sql.
*/

CREATE TABLE IF NOT EXISTS visit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path text NOT NULL,
  user_agent text,
  referrer text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE visit_logs ENABLE ROW LEVEL SECURITY;

-- Access rules for this table are in 20261223150000_admin_access_rules.sql.
