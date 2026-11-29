require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("node:path");

const evalRoutes = require("./routes/eval");
const resultsRoutes = require("./routes/results");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "unavailable",
    time: new Date().toISOString(),
  });
});
app.use("/api", (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "Database unavailable" });
  }
  next();
});
app.use("/api/eval", evalRoutes);
app.use("/api/results", resultsRoutes);
app.use(express.static(path.join(__dirname, "../frontend/build")));

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body" });
  }
  next(err);
});

async function start() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/llm_eval_harness";
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

if (require.main === module) {
  start().catch(err => {
    console.error("Server startup failed:", err.message);
    process.exitCode = 1;
  });
}

module.exports = app;
