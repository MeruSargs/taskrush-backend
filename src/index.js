require("dotenv").config();
const express   = require("express");
const cors      = require("cors");
const helmet    = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes  = require("./routes/auth");
const catRoutes   = require("./routes/categories");
const taskRoutes  = require("./routes/tasks");
const userRoutes  = require("./routes/users");

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.set("trust proxy", 1);
app.use(rateLimit({ windowMs: 60000, max: 200 }));
app.use(express.json({ limit: "10mb" }));

app.get("/health", (req, res) => res.json({ status: "ok", service: "TaskRush API v1" }));

app.use("/v1/auth",       authRoutes);
app.use("/v1/categories", catRoutes);
app.use("/v1/tasks",      taskRoutes);
app.use("/v1/users",      userRoutes);

app.use((req, res) => res.status(404).json({ error: { code: "not_found", message: "Route not found" } }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: { code: "server_error", message: "Internal server error" } });
});

app.listen(PORT, () => {
  console.log("TaskRush API running on port " + PORT);
});
module.exports = app;