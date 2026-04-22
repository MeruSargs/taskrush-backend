const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }
    : {
        host:     process.env.DB_HOST || "localhost",
        port:     process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || "taskrush",
        user:     process.env.DB_USER || "postgres",
        password: process.env.DB_PASSWORD || "",
      }
);

pool.on("connect", () => console.log("Connected to PostgreSQL"));
pool.on("error",   (err) => console.error("DB error:", err.message));

const query = (text, params) => pool.query(text, params);

const withTransaction = async (cb) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await cb(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

module.exports = { query, withTransaction, pool };