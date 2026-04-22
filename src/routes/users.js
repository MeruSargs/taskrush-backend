const router = require("express").Router();
const { authenticate } = require("../middleware/auth");
const { query } = require("../db");

const fmt = (u) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  avatar_url: u.avatar_url, rating: parseFloat(u.rating)||0,
  review_count: u.review_count, completed_task_count: u.completed_task_count,
  is_verified: u.is_verified, created_at: u.created_at
});

router.get("/me", authenticate, (req, res) => res.json({ data: fmt(req.user) }));

router.put("/me", authenticate, async (req, res) => {
  try {
    const { name, phone } = req.body;
    const { rows } = await query(
      "UPDATE users SET name=COALESCE($1,name), phone=COALESCE($2,phone) WHERE id=$3 RETURNING *",
      [name, phone, req.user.id]
    );
    res.json({ data: fmt(rows[0]) });
  } catch (err) { res.status(500).json({ error: { code: "server_error", message: "Update failed" } }); }
});

router.post("/me/device-token", authenticate, async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: { code: "validation", message: "Token required" } });
    await query("UPDATE users SET apn_token=$1 WHERE id=$2", [token, req.user.id]);
    res.json({ data: { success: true } });
  } catch (err) { res.status(500).json({ error: { code: "server_error", message: "Failed" } }); }
});

module.exports = router;