require("dotenv").config();
const { query } = require("./index");

async function migrate() {
  console.log("Running migrations...");

  await query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS users (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name          VARCHAR(100) NOT NULL,
      email         VARCHAR(255) UNIQUE NOT NULL,
      phone         VARCHAR(30)  NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role          VARCHAR(10)  NOT NULL CHECK (role IN ('client','worker')),
      avatar_url    TEXT,
      rating        DECIMAL(3,2) DEFAULT 0,
      review_count  INT DEFAULT 0,
      completed_task_count INT DEFAULT 0,
      is_verified   BOOLEAN DEFAULT false,
      apn_token     TEXT,
      stripe_customer_id  TEXT,
      stripe_account_id   TEXT,
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      updated_at    TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name_cz    VARCHAR(50) NOT NULL,
      name_en    VARCHAR(50) NOT NULL,
      emoji      VARCHAR(10) NOT NULL,
      is_active  BOOLEAN DEFAULT true,
      sort_order INT DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title          VARCHAR(200) NOT NULL,
      task_description TEXT NOT NULL,
      category_id    UUID REFERENCES categories(id),
      client_id      UUID REFERENCES users(id) NOT NULL,
      worker_id      UUID REFERENCES users(id),
      status         VARCHAR(20) DEFAULT 'open'
                     CHECK (status IN ('open','accepted','in_progress','proof_sent','completed','cancelled','disputed')),
      urgency        VARCHAR(10) DEFAULT 'today'
                     CHECK (urgency IN ('urgent','today','flexible')),
      address_from   VARCHAR(300) NOT NULL,
      lat_from       DECIMAL(10,7) DEFAULT 50.0755,
      lng_from       DECIMAL(10,7) DEFAULT 14.4378,
      address_to     VARCHAR(300),
      lat_to         DECIMAL(10,7),
      lng_to         DECIMAL(10,7),
      price          DECIMAL(10,2) NOT NULL,
      service_fee    DECIMAL(10,2) NOT NULL DEFAULT 0,
      total_charged  DECIMAL(10,2) NOT NULL DEFAULT 0,
      worker_earnings DECIMAL(10,2) NOT NULL DEFAULT 0,
      proof_photo_urls TEXT[],
      is_confirmed   BOOLEAN DEFAULT false,
      stripe_payment_intent_id TEXT,
      created_at     TIMESTAMPTZ DEFAULT NOW(),
      accepted_at    TIMESTAMPTZ,
      completed_at   TIMESTAMPTZ,
      updated_at     TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS tasks_status_idx   ON tasks(status);
    CREATE INDEX IF NOT EXISTS tasks_client_idx   ON tasks(client_id);
    CREATE INDEX IF NOT EXISTS tasks_worker_idx   ON tasks(worker_id);

    CREATE TABLE IF NOT EXISTS payments (
      id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      task_id        UUID REFERENCES tasks(id) NOT NULL,
      client_id      UUID REFERENCES users(id) NOT NULL,
      worker_id      UUID REFERENCES users(id),
      amount         DECIMAL(10,2) NOT NULL,
      service_fee    DECIMAL(10,2) NOT NULL,
      total_amount   DECIMAL(10,2) NOT NULL,
      stripe_payment_intent_id TEXT NOT NULL,
      stripe_transfer_id       TEXT,
      status         VARCHAR(20) DEFAULT 'pending'
                     CHECK (status IN ('pending','held','released','refunded')),
      created_at     TIMESTAMPTZ DEFAULT NOW(),
      released_at    TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      task_id      UUID REFERENCES tasks(id) NOT NULL,
      from_user_id UUID REFERENCES users(id) NOT NULL,
      to_user_id   UUID REFERENCES users(id) NOT NULL,
      rating       INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment      TEXT,
      created_at   TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(task_id, from_user_id)
    );
  `);

  console.log("All tables created!");
  process.exit(0);
}

migrate().catch(err => { console.error("Migration failed:", err); process.exit(1); });