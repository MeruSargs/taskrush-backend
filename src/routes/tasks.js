const router = require("express").Router();
const { authenticate, requireClient, requireWorker } = require("../middleware/auth");
const { query, withTransaction } = require("../db");

const FEE = parseFloat(process.env.SERVICE_FEE_PERCENT || "10") / 100;

// GET /tasks
router.get("/", authenticate, async (req, res) => {
  try {
    const { category_id } = req.query;
    if (req.user.role === "worker") {
      let sql = "SELECT t.*, c.name_cz, c.name_en, c.emoji, u.name AS client_name, u.rating AS client_rating FROM tasks t JOIN categories c ON t.category_id=c.id JOIN users u ON t.client_id=u.id WHERE t.status='open'";
      const params = [];
      if (category_id) { params.push(category_id); sql += " AND t.category_id=$" + params.length; }
      sql += " ORDER BY t.created_at DESC LIMIT 50";
      const { rows } = await query(sql, params);
      return res.json({ data: rows });
    } else {
      const { rows } = await query(
        "SELECT t.*, c.name_cz, c.name_en, c.emoji, w.name AS worker_name FROM tasks t JOIN categories c ON t.category_id=c.id LEFT JOIN users w ON t.worker_id=w.id WHERE t.client_id=$1 ORDER BY t.created_at DESC",
        [req.user.id]
      );
      return res.json({ data: rows });
    }
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

// POST /tasks
router.post("/", authenticate, requireClient, async (req, res) => {
  try {
    const { title, task_description, category_id, urgency, address_from, lat_from, lng_from, address_to, lat_to, lng_to, price } = req.body;
    if (!title || !category_id || !address_from || !price)
      return res.status(400).json({ error: { code: "validation", message: "title, category_id, address_from, price required" } });

    const p = parseFloat(price);
    const fee     = Math.round(p * FEE * 100) / 100;
    const total   = p + fee;
    const earning = p;

    const { rows } = await query(
      "INSERT INTO tasks (title,task_description,category_id,client_id,urgency,address_from,lat_from,lng_from,address_to,lat_to,lng_to,price,service_fee,total_charged,worker_earnings) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *",
      [title, task_description||"", category_id, req.user.id, urgency||"today", address_from, lat_from||50.0755, lng_from||14.4378, address_to||null, lat_to||null, lng_to||null, p, fee, total, earning]
    );
    res.status(201).json({ data: rows[0] });
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

// GET /tasks/:id
router.get("/:id", authenticate, async (req, res) => {
  try {
    const { rows } = await query("SELECT t.*,c.name_cz,c.name_en,c.emoji FROM tasks t JOIN categories c ON t.category_id=c.id WHERE t.id=$1", [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: { code: "not_found", message: "Task not found" } });
    res.json({ data: rows[0] });
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

// POST /tasks/:id/accept
router.post("/:id/accept", authenticate, requireWorker, async (req, res) => {
  try {
    const { rows } = await query(
      "UPDATE tasks SET status='accepted', worker_id=$1, accepted_at=NOW() WHERE id=$2 AND status='open' RETURNING *",
      [req.user.id, req.params.id]
    );
    if (!rows.length) return res.status(409).json({ error: { code: "already_taken", message: "Task no longer available" } });
    res.json({ data: rows[0] });
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

// POST /tasks/:id/proof
router.post("/:id/proof", authenticate, requireWorker, async (req, res) => {
  try {
    const { proof_photo_urls } = req.body;
    if (!proof_photo_urls || !proof_photo_urls.length)
      return res.status(400).json({ error: { code: "validation", message: "At least one photo required" } });
    const { rows } = await query(
      "UPDATE tasks SET status='proof_sent', proof_photo_urls=$1 WHERE id=$2 AND worker_id=$3 AND status IN ('accepted','in_progress') RETURNING *",
      [proof_photo_urls, req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: { code: "not_found", message: "Task not found or not yours" } });
    res.json({ data: rows[0] });
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

// POST /tasks/:id/confirm
router.post("/:id/confirm", authenticate, requireClient, async (req, res) => {
  try {
    const { rows } = await query("SELECT * FROM tasks WHERE id=$1 AND client_id=$2 AND status='proof_sent'", [req.params.id, req.user.id]);
    if (!rows.length) return res.status(404).json({ error: { code: "not_found", message: "Task not found" } });

    await withTransaction(async (client) => {
      await client.query("UPDATE tasks SET status='completed', is_confirmed=true, completed_at=NOW() WHERE id=$1", [req.params.id]);
      await client.query("UPDATE users SET completed_task_count=completed_task_count+1 WHERE id=$1", [rows[0].worker_id]);
    });
    res.json({ data: { success: true } });
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

// POST /tasks/:id/cancel
router.post("/:id/cancel", authenticate, async (req, res) => {
  try {
    const { rows } = await query("SELECT * FROM tasks WHERE id=$1", [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: { code: "not_found", message: "Task not found" } });
    const t = rows[0];
    if (t.client_id !== req.user.id && t.worker_id !== req.user.id)
      return res.status(403).json({ error: { code: "forbidden", message: "Not your task" } });
    if (["completed","cancelled"].includes(t.status))
      return res.status(409).json({ error: { code: "invalid_status", message: "Cannot cancel" } });
    await query("UPDATE tasks SET status='cancelled' WHERE id=$1", [req.params.id]);
    res.json({ data: { success: true } });
  } catch (err) { console.error(err); res.status(500).json({ error: { code: "server_error", message: err.message } }); }
});

module.exports = router;