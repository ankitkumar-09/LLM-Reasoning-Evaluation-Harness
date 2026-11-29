const express = require("express");
const router = express.Router();
const EvalRun = require("../models/EvalRun");
const { COMMODITIES } = require("../utils/evalEngine");

const newestFirst = { triggeredAt: -1, _id: -1 };

// GET /api/results
// Returns all eval runs, newest first, without full predictions array (summary)
router.get("/", async (req, res) => {
  try {
    const runs = await EvalRun.find({}, {
      runId: 1,
      triggeredAt: 1,
      completedAt: 1,
      status: 1,
      datasetInfo: 1,
      bestModel: 1,
      "results.modelName": 1,
      "results.commodity": 1,
      "results.metrics": 1,
      "results.trainingDuration": 1,
    }).sort(newestFirst).limit(50).lean();

    res.json(runs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/results/latest
// Returns the most recent eval run per commodity
router.get("/latest", async (req, res) => {
  try {
    const latest = {};

    for (const c of COMMODITIES) {
      const run = await EvalRun.findOne({ "datasetInfo.commodity": c }).sort(newestFirst).lean();
      if (run) latest[c] = run;
    }

    res.json(latest);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/results/:runId
// Returns a single full run including predictions
router.get("/:runId", async (req, res) => {
  try {
    const run = await EvalRun.findOne({ runId: req.params.runId });
    if (!run) return res.status(404).json({ error: "Run not found" });
    res.json(run);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/results/:runId
router.delete("/:runId", async (req, res) => {
  try {
    const result = await EvalRun.deleteOne({ runId: req.params.runId });
    if (!result.deletedCount) return res.status(404).json({ error: "Run not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/results/compare/models?commodity=onion
// Returns aggregated metric comparison across models for a commodity
router.get("/compare/models", async (req, res) => {
  try {
    const { commodity } = req.query;
    if (!COMMODITIES.includes(commodity)) {
      return res.status(400).json({ error: "commodity must be onion, potato, or pulse" });
    }

    const runs = await EvalRun.find(
      { "datasetInfo.commodity": commodity, status: "completed" },
      { "results.modelName": 1, "results.metrics": 1 }
    ).sort(newestFirst).limit(10).lean();

    // Aggregate average metrics per model across last 10 runs
    const modelMap = {};
    for (const run of runs) {
      for (const r of run.results) {
        if (!modelMap[r.modelName]) modelMap[r.modelName] = { count: 0, mae: 0, rmse: 0, mape: 0, r2: 0 };
        modelMap[r.modelName].count++;
        modelMap[r.modelName].mae += r.metrics.mae;
        modelMap[r.modelName].rmse += r.metrics.rmse;
        modelMap[r.modelName].mape += r.metrics.mape;
        modelMap[r.modelName].r2 += r.metrics.r2;
      }
    }

    const comparison = Object.entries(modelMap).map(([model, data]) => ({
      model,
      avgMAE: parseFloat((data.mae / data.count).toFixed(3)),
      avgRMSE: parseFloat((data.rmse / data.count).toFixed(3)),
      avgMAPE: parseFloat((data.mape / data.count).toFixed(2)),
      avgR2: parseFloat((data.r2 / data.count).toFixed(4)),
      runsIncluded: data.count,
    }));

    res.json({ commodity, comparison });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
