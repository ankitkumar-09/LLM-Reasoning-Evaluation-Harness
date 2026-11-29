const mongoose = require("mongoose");

const MetricSchema = new mongoose.Schema({
  mae: Number,
  rmse: Number,
  mape: Number,
  r2: Number,
  variance: Number,
});

const ModelResultSchema = new mongoose.Schema({
  modelName: String,   // e.g. "RandomForest", "XGBoost", "LSTM", "LinearRegression"
  commodity: String,   // e.g. "onion", "potato", "pulse"
  metrics: MetricSchema,
  predictions: [Number],
  actuals: [Number],
  trainingDuration: Number,  // ms
});

const EvalRunSchema = new mongoose.Schema({
  runId: { type: String, required: true, unique: true },
  triggeredAt: { type: Date, default: Date.now },
  completedAt: Date,
  status: { type: String, enum: ["running", "completed", "failed"], default: "running" },
  datasetInfo: {
    commodity: String,
    totalRows: Number,
    trainRows: Number,
    testRows: Number,
    dateRange: { from: String, to: String },
  },
  results: [ModelResultSchema],
  bestModel: String,
  notes: String,
});

module.exports = mongoose.model("EvalRun", EvalRunSchema);
