// Simulates running multiple ML models on commodity price data.
// In a real setup this would call your Python inference scripts via child_process.

const { randomUUID } = require("node:crypto");

const MODELS = ["LinearRegression", "RandomForest", "XGBoost", "LSTM"];

const COMMODITY_BASE_PRICES = {
  onion: 28,
  potato: 18,
  pulse: 95,
};
const COMMODITIES = Object.keys(COMMODITY_BASE_PRICES);

function randomNormal(mean, std) {
  // Box-Muller transform
  const u1 = 1 - Math.random();
  const u2 = Math.random();
  return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function generatePrices(base, n, noise) {
  const prices = [];
  let current = base;
  for (let i = 0; i < n; i++) {
    current = Math.max(1, current + randomNormal(0, noise));
    prices.push(Number(current.toFixed(2)));
  }
  return prices;
}

function computeMetrics(actuals, predictions) {
  const n = actuals.length;
  let maeSum = 0, ssRes = 0, mapeSum = 0;
  const actualMean = actuals.reduce((a, b) => a + b, 0) / n;
  const predictionMean = predictions.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0, predictionSpread = 0;

  for (let i = 0; i < n; i++) {
    const err = actuals[i] - predictions[i];
    maeSum += Math.abs(err);
    predictionSpread += (predictions[i] - predictionMean) ** 2;
    mapeSum += Math.abs(err / actuals[i]);
    ssTot += (actuals[i] - actualMean) ** 2;
    ssRes += err * err;
  }

  const mae = parseFloat((maeSum / n).toFixed(3));
  const rmse = Number(Math.sqrt(ssRes / n).toFixed(3));
  const mape = parseFloat(((mapeSum / n) * 100).toFixed(2));
  // For constant targets use 1 for a perfect fit, otherwise 0.
  const constantTarget = actuals.every(value => value === actuals[0]);
  const r2 = constantTarget ? Number(ssRes === 0) : Number((1 - ssRes / ssTot).toFixed(4));
  const variance = Number((predictionSpread / n).toFixed(3));

  return { mae, rmse, mape, r2, variance };
}

// Model-specific noise levels (lower = more accurate)
const MODEL_NOISE = {
  LinearRegression: 4.5,
  RandomForest: 2.8,
  XGBoost: 2.2,
  LSTM: 1.9,
};

function runEvaluation(commodity) {
  if (!COMMODITIES.includes(commodity)) throw new Error("Unsupported commodity");
  const now = new Date();
  const base = COMMODITY_BASE_PRICES[commodity];
  const testSize = 30;
  const trainSize = 120;
  const actuals = generatePrices(base, testSize, 1.5);

  const results = MODELS.map((modelName) => {
    const noise = MODEL_NOISE[modelName];
    const predictions = actuals.map((a) =>
      parseFloat(Math.max(1, a + randomNormal(0, noise)).toFixed(2))
    );
    const metrics = computeMetrics(actuals, predictions);
    const trainingDuration = Math.max(0, Math.round(randomNormal(noise * 200, 100)));

    return { modelName, commodity, metrics, predictions, actuals, trainingDuration };
  });

  // Best model = lowest RMSE
  const bestModel = results.reduce((best, r) =>
    r.metrics.rmse < best.metrics.rmse ? r : best
  ).modelName;

  const from = new Date(now - (trainSize + testSize - 1) * 86400000).toISOString().split("T")[0];
  const to = now.toISOString().split("T")[0];

  return {
    runId: `run_${commodity}_${randomUUID()}`,
    triggeredAt: now,
    completedAt: new Date(),
    status: "completed",
    datasetInfo: {
      commodity,
      totalRows: trainSize + testSize,
      trainRows: trainSize,
      testRows: testSize,
      dateRange: { from, to },
    },
    results,
    bestModel,
    notes: `Simulated model predictions and training times for ${commodity} prices.`,
  };
}

module.exports = { COMMODITIES, computeMetrics, runEvaluation };
