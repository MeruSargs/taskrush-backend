const jwt   = require("jsonwebtoken");
const { query } = require("../db");

const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return res.status(401).json({ error: { code: "unauthorized", message: "Token required" } });
    }
    const token   = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await query("SELECT * FROM users WHERE id = $1", [decoded.userId]);
    if (!rows.length) return res.status(401).json({ error: { code: "user_not_found", message: "User not found" } });
    req.user = rows[0];
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") return res.status(401).json({ error: { code: "token_expired", message: "Token expired" } });
    return res.status(401).json({ error: { code: "invalid_token", message: "Invalid token" } });
  }
};

const requireClient = (req, res, next) => {
  if (req.user.role !== "client") return res.status(403).json({ error: { code: "forbidden", message: "Clients only" } });
  next();
};

const requireWorker = (req, res, next) => {
  if (req.user.role !== "worker") return res.status(403).json({ error: { code: "forbidden", message: "Workers only" } });
  next();
};

module.exports = { authenticate, requireClient, requireWorker };