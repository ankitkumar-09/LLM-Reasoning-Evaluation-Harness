const test = require("node:test");
const assert = require("node:assert/strict");
const { COMMODITIES, computeMetrics, runEvaluation } = require("../utils/evalEngine");

test("metrics match hand-calculated errors and prediction variance", () => {
  assert.deepEqual(computeMetrics([2, 4], [1, 5]), {
    mae: 1, rmse: 1, mape: 37.5, r2: 0, variance: 4,
  });
});

test("constant prices have finite R² for perfect and imperfect predictions", () => {
  const prices = Array(30).fill(1.1);
  assert.equal(computeMetrics(prices, prices).r2, 1);
  assert.equal(computeMetrics(prices, Array(30).fill(2)).r2, 0);
});

test("each commodity produces four ranked models on the same test dates", () => {
  for (const commodity of COMMODITIES) {
    const run = runEvaluation(commodity);
    const { totalRows, trainRows, testRows, dateRange } = run.datasetInfo;
    assert.equal((Date.parse(dateRange.to) - Date.parse(dateRange.from)) / 86400000 + 1, totalRows);
    assert.equal(totalRows, trainRows + testRows);
    assert.equal(new Set(run.results.map(r => r.modelName)).size, 4);
    for (const result of run.results) {
      assert.equal(result.commodity, commodity);
      assert.deepEqual(result.actuals, run.results[0].actuals);
      assert.equal(result.actuals.length, testRows);
      assert.equal(result.predictions.length, testRows);
      assert.ok(result.trainingDuration >= 0);
      assert.ok(Object.values(result.metrics).every(Number.isFinite));
    }
    const winner = run.results.find(r => r.modelName === run.bestModel);
    assert.equal(winner.metrics.rmse, Math.min(...run.results.map(r => r.metrics.rmse)));
  }
});

test("rapid evaluations have unique IDs", () => {
  const ids = Array.from({ length: 100 }, () => runEvaluation("onion").runId);
  assert.equal(new Set(ids).size, ids.length);
});
