const router = require("express").Router();
const { authenticate } = require("../middleware/auth");
const { query } = require("../db");

// GET /categories - returns all active categories sorted by order
router.get("/", authenticate, async (req, res) => {
  try {
    const { rows } = await query(
      "SELECT id, name_cz, name_en, emoji, is_active, sort_order, created_at FROM categories WHERE is_active = true ORDER BY sort_order ASC"
    );
    res.json({ data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: { code: "server_error", message: "Failed to load categories" } });
  }
});

// POST /categories - add new category (admin only - easy to add without app update!)
router.post("/", authenticate, async (req, res) => {
  try {
    const { name_cz, name_en, emoji, sort_order = 99 } = req.body;
    if (!name_cz || !name_en || !emoji)
      return res.status(400).json({ error: { code: "validation", message: "name_cz, name_en, emoji required" } });
    const { rows } = await query(
      "INSERT INTO categories (name_cz, name_en, emoji, sort_order) VALUES ($1,$2,$3,$4) RETURNING *",
      [name_cz, name_en, emoji, sort_order]
    );
    res.status(201).json({ data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: { code: "server_error", message: "Failed to create category" } });
  }
});

// PATCH /categories/:id - update or disable category
router.patch("/:id", authenticate, async (req, res) => {
  try {
    const { name_cz, name_en, emoji, is_active, sort_order } = req.body;
    const { rows } = await query(
      "UPDATE categories SET name_cz=COALESCE($1,name_cz), name_en=COALESCE($2,name_en), emoji=COALESCE($3,emoji), is_active=COALESCE($4,is_active), sort_order=COALESCE($5,sort_order) WHERE id=$6 RETURNING *",
      [name_cz, name_en, emoji, is_active, sort_order, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: { code: "not_found", message: "Category not found" } });
    res.json({ data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: { code: "server_error", message: "Failed to update category" } });
  }
});

module.exports = router;