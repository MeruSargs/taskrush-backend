const router  = require("express").Router();
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const { query } = require("../db");

const makeToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });

const fmtUser = (u) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  avatar_url: u.avatar_url, rating: parseFloat(u.rating) || 0,
  review_count: u.review_count, completed_task_count: u.completed_task_count,
  is_verified: u.is_verified, created_at: u.created_at
});

// POST /auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    if (!name || !email || !phone || !password || !role)
      return res.status(400).json({ error: { code: "validation", message: "All fields required" } });
    if (!["client","worker"].includes(role))
      return res.status(400).json({ error: { code: "validation", message: "Invalid role" } });

    const existing = await query("SELECT id FROM users WHERE email = $1", [email]);
    if (existing.rows.length)
      return res.status(409).json({ error: { code: "email_taken", message: "Email already registered" } });

    const hash = await bcrypt.hash(password, 12);
    const { rows } = await query(
      "INSERT INTO users (name,email,phone,password_hash,role) VALUES ($1,$2,$3,$4,$5) RETURNING *",
      [name, email, phone, hash, role]
    );
    res.status(201).json({ data: { token: makeToken(rows[0].id), user: fmtUser(rows[0]) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: { code: "server_error", message: "Registration failed" } });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: { code: "validation", message: "Email and password required" } });

    const { rows } = await query("SELECT * FROM users WHERE email = $1", [email]);
    if (!rows.length)
      return res.status(401).json({ error: { code: "invalid_credentials", message: "Invalid email or password" } });

    const ok = await bcrypt.compare(password, rows[0].password_hash);
    if (!ok)
      return res.status(401).json({ error: { code: "invalid_credentials", message: "Invalid email or password" } });

    res.json({ data: { token: makeToken(rows[0].id), user: fmtUser(rows[0]) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: { code: "server_error", message: "Login failed" } });
  }
});

// POST /auth/logout
router.post("/logout", (req, res) => res.json({ data: { success: true } }));

module.exports = router;