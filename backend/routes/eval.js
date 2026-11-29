const express = require("express");
const router = express.Router();
const EvalRun = require("../models/EvalRun");
const { COMMODITIES, runEvaluation } = require("../utils/evalEngine");

// POST /api/eval/run
// Body: { commodity: "onion" | "potato" | "pulse" }
router.post("/run", async (req, res) => {
  const commodity = req.body?.commodity;

  if (!COMMODITIES.includes(commodity)) {
    return res.status(400).json({ error: "commodity must be onion, potato, or pulse" });
  }

  try {
    const run = await EvalRun.create(await runEvaluation(commodity));
    res.status(201).json({ message: "Evaluation complete", runId: run.runId, data: run });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Evaluation failed", details: err.message });
  }
});

// POST /api/eval/run-all
// Runs evaluation for all three commodities at once
router.post("/run-all", async (req, res) => {
  const savedRuns = [];
  try {
    for (const commodity of COMMODITIES) {
      const run = await EvalRun.create(await runEvaluation(commodity));
      savedRuns.push({ runId: run.runId, commodity, bestModel: run.bestModel });
    }

    res.status(201).json({ message: "All evaluations complete", runs: savedRuns });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Batch evaluation failed", runs: savedRuns });
  }
});

module.exports = router;
