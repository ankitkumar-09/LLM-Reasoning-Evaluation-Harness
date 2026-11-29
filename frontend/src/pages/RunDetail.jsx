import React, { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, ResponsiveContainer,
} from "recharts";
import { api } from "../api";

const MODEL_COLORS = {
  LinearRegression: "#3b82f6",
  RandomForest: "#10b981",
  XGBoost: "#f59e0b",
  LSTM: "#8b5cf6",
};

const METRICS = [
  { key: "mae", label: "MAE", desc: "Mean Absolute Error", lower: true },
  { key: "rmse", label: "RMSE", desc: "Root Mean Squared Error", lower: true },
  { key: "mape", label: "MAPE %", desc: "Mean Abs % Error", lower: true },
  { key: "r2", label: "R²", desc: "Coefficient of Determination", lower: false },
];

export default function RunDetail({ runId, onBack }) {
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("predictions");
  const [selectedModel, setSelectedModel] = useState(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    api.getRun(runId).then((res) => {
      if (!current) return;
      setRun(res.data);
      setSelectedModel(res.data.bestModel);
    }).catch(err => {
      if (current) setError(err.response?.status === 404 ? "Run not found." : "Could not load this run.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [runId]);

  if (loading) return <div style={{ padding: 48, textAlign: "center" }}><span className="spinner" /></div>;
  if (error) return <div role="alert" className="empty-state">{error} <button className="btn btn-ghost" onClick={onBack}>← Back</button></div>;

  // Build prediction chart data
  const selectedResult = run.results.find((r) => r.modelName === selectedModel);
  const predChartData = selectedResult
    ? selectedResult.actuals.map((a, i) => ({
        index: i + 1,
        Actual: parseFloat(a.toFixed(2)),
        Predicted: parseFloat(selectedResult.predictions[i].toFixed(2)),
      }))
    : [];

  // Build metrics comparison bar data
  const metricsData = METRICS.map(({ key, label }) => {
    const entry = { metric: label };
    run.results.forEach((r) => { entry[r.modelName] = r.metrics[key]; });
    return entry;
  });

  // Build training duration bar data
  const durationData = run.results.map((r) => ({
    model: r.modelName,
    ms: r.trainingDuration,
  }));

  const fmtDate = (d) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div>
      {/* Back + header */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 16, marginBottom: 24 }}>
        <button className="btn btn-ghost" onClick={onBack} style={{ marginTop: 2 }}>← Back</button>
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <h2 style={{ fontFamily: "var(--font-mono)", fontSize: 18, color: "var(--text)", marginBottom: 2 }}>
            Run Detail
          </h2>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text3)" }}>{run.runId}</div>
        </div>
        <span className="badge badge-green" style={{ marginLeft: "auto", alignSelf: "center" }}>{run.status}</span>
      </div>

      {/* Run meta */}
      <div className="detail-grid">
        {[
          { label: "Commodity", val: run.datasetInfo?.commodity?.toUpperCase() },
          { label: "Best Model", val: run.bestModel },
          { label: "Total Rows", val: run.datasetInfo?.totalRows },
          { label: "Triggered", val: fmtDate(run.triggeredAt) },
        ].map(({ label, val }) => (
          <div key={label} className="card" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--text3)", marginBottom: 4 }}>{label}</div>
            <div style={{ fontSize: 14, fontFamily: "var(--font-mono)", color: "var(--amber)", fontWeight: 600 }}>{val}</div>
          </div>
        ))}
      </div>

      {/* Metrics grid per model */}
      <div className="section-title" style={{ marginBottom: 12 }}>Model Metrics</div>
      <div style={{ overflowX: "auto", marginBottom: 24 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>MAE ↓</th>
              <th>RMSE ↓</th>
              <th>MAPE % ↓</th>
              <th>R² ↑</th>
              <th>Train Time</th>
              <th>Rank</th>
            </tr>
          </thead>
          <tbody>
            {[...run.results]
              .sort((a, b) => a.metrics.rmse - b.metrics.rmse)
              .map((r, i) => (
                <tr key={r.modelName}
                  style={{ cursor: "pointer", background: selectedModel === r.modelName ? "var(--bg3)" : "" }}
                  onClick={() => setSelectedModel(r.modelName)}>
                  <td style={{ color: MODEL_COLORS[r.modelName], fontWeight: 600 }}>
                    {i === 0 ? "★ " : ""}{r.modelName}
                  </td>
                  <td>{r.metrics.mae}</td>
                  <td style={{ color: "var(--amber)" }}>{r.metrics.rmse}</td>
                  <td>{r.metrics.mape}%</td>
                  <td style={{ color: "var(--green)" }}>{r.metrics.r2}</td>
                  <td>{r.trainingDuration} ms</td>
                  <td>
                    <span className={`badge ${i === 0 ? "badge-green" : i === 1 ? "badge-amber" : "badge-blue"}`}>
                      #{i + 1}
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 16 }}>
        {["predictions", "metrics_chart", "duration"].map((tab) => (
          <button key={tab} className={`btn ${activeTab === tab ? "btn-primary" : "btn-secondary"}`}
            style={{ fontSize: 11 }}
            onClick={() => setActiveTab(tab)}>
            {tab === "predictions" ? "Prediction vs Actual" : tab === "metrics_chart" ? "Metrics Comparison" : "Training Time"}
          </button>
        ))}
      </div>

      {/* Charts */}
      <div className="card">
        {activeTab === "predictions" && (
          <>
            <div className="card-header">
              <span className="card-title">Predicted vs Actual Prices</span>
              <select aria-label="Prediction model" value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)}>
                {run.results.map((r) => (
                  <option key={r.modelName} value={r.modelName}>{r.modelName}</option>
                ))}
              </select>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={predChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="index" stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 11 }} label={{ value: "Test Index", position: "insideBottom", offset: -2, fill: "var(--text3)", fontSize: 11 }} />
                <YAxis stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 6, fontFamily: "var(--font-mono)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 12 }} />
                <Line type="monotone" dataKey="Actual" stroke="#e2e8f0" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="Predicted" stroke={MODEL_COLORS[selectedModel]} strokeWidth={2} dot={false} strokeDasharray="5 3" />
              </LineChart>
            </ResponsiveContainer>
          </>
        )}

        {activeTab === "metrics_chart" && (
          <>
            <div className="card-header"><span className="card-title">Metrics Comparison Across Models</span></div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={metricsData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="metric" stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                <YAxis stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 6, fontFamily: "var(--font-mono)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 12 }} />
                {run.results.map((r) => (
                  <Bar key={r.modelName} dataKey={r.modelName} fill={MODEL_COLORS[r.modelName]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </>
        )}

        {activeTab === "duration" && (
          <>
            <div className="card-header"><span className="card-title">Simulated Training Duration (ms)</span></div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={durationData} layout="vertical" margin={{ top: 5, right: 40, left: 80, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                <YAxis dataKey="model" type="category" stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 6, fontFamily: "var(--font-mono)", fontSize: 12 }} />
                <Bar dataKey="ms" radius={[0, 3, 3, 0]}
                  fill="var(--amber)"
                  label={{ position: "right", fill: "var(--text3)", fontFamily: "var(--font-mono)", fontSize: 11, formatter: (v) => `${v}ms` }}
                />
              </BarChart>
            </ResponsiveContainer>
          </>
        )}
      </div>
    </div>
  );
}
