import React, { useState, useEffect } from "react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";
import { api } from "../api";

const MODEL_COLORS = {
  LinearRegression: "#3b82f6",
  RandomForest: "#10b981",
  XGBoost: "#f59e0b",
  LSTM: "#8b5cf6",
};

export default function Compare() {
  const [commodity, setCommodity] = useState("onion");
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    setData(null);
    setError(false);
    api.compareModels(commodity).then(res => {
      if (current) setData(res.data);
    }).catch(() => {
      if (current) setError(true);
    });
    return () => { current = false; };
  }, [commodity]);

  const comparison = data?.commodity === commodity ? data.comparison : null;
  const metrics = [
    { field: "avgRMSE", label: "Avg RMSE", axis: "Low RMSE" },
    { field: "avgMAE", label: "Avg MAE", axis: "Low MAE" },
    { field: "avgMAPE", label: "Avg MAPE%", axis: "Low MAPE" },
    { field: "avgR2", label: "Avg R²", axis: "High R²" },
  ];
  const radarData = [];
  const barData = [];
  if (comparison?.length) {
    for (const { field, label, axis } of metrics) {
      const values = comparison.map(row => row[field]);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const radar = { metric: axis };
      const bars = { metric: label };
      for (const row of comparison) {
        const distance = field === "avgR2" ? row[field] - min : max - row[field];
        radar[row.model] = max === min ? 100 : Math.round(100 * distance / (max - min));
        bars[row.model] = row[field];
      }
      radarData.push(radar);
      barData.push(bars);
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ fontFamily: "var(--font-mono)", fontSize: 20, color: "var(--text)", marginBottom: 4 }}>
          Model Comparison
        </h2>
        <p style={{ color: "var(--text3)", fontSize: 13 }}>
          Aggregate metrics across the last 10 runs per commodity
        </p>
      </div>

      {/* Commodity selector */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text3)" }}>Commodity:</span>
          {["onion", "potato", "pulse"].map((c) => (
            <button
              key={c}
              className={`btn ${commodity === c ? "btn-primary" : "btn-secondary"}`}
              style={{ fontSize: 12 }}
              aria-pressed={commodity === c} onClick={() => setCommodity(c)}>
              {c === "onion" ? "🧅" : c === "potato" ? "🥔" : "🫘"} {c}
            </button>
          ))}
        </div>
      </div>

      {!comparison && !error && <div style={{ textAlign: "center", padding: 48 }}><span className="spinner" /></div>}
      {error && <div className="empty-state"><div className="empty-icon">📭</div>Could not load the comparison.</div>}

      {comparison?.length === 0 && <div className="empty-state">No evaluations for {commodity} yet. Run one from the dashboard.</div>}

      {comparison?.length > 0 && (
        <>
          {/* Summary table */}
          <div className="section-title">Aggregated Metrics</div>
          <div className="card table-scroll" style={{ padding: 0, marginBottom: 24 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Avg MAE ↓</th>
                  <th>Avg RMSE ↓</th>
                  <th>Avg MAPE % ↓</th>
                  <th>Avg R² ↑</th>
                  <th>Runs Used</th>
                </tr>
              </thead>
              <tbody>
                {[...comparison]
                  .sort((a, b) => a.avgRMSE - b.avgRMSE)
                  .map((row, i) => (
                    <tr key={row.model}>
                      <td style={{ color: MODEL_COLORS[row.model], fontWeight: 600 }}>
                        {i === 0 ? "★ " : ""}{row.model}
                      </td>
                      <td>{row.avgMAE}</td>
                      <td style={{ color: "var(--amber)" }}>{row.avgRMSE}</td>
                      <td>{row.avgMAPE}%</td>
                      <td style={{ color: "var(--green)" }}>{row.avgR2}</td>
                      <td style={{ color: "var(--text3)" }}>{row.runsIncluded}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Charts */}
          <div className="comparison-grid">
            {/* Radar */}
            <div className="card">
              <div className="card-header"><span className="card-title">Performance Radar (normalized)</span></div>
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontFamily: "var(--font-mono)", fontSize: 10, fill: "var(--text3)" }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--text3)" }} />
                  {comparison.map((c) => (
                    <Radar key={c.model} name={c.model} dataKey={c.model}
                      stroke={MODEL_COLORS[c.model]} fill={MODEL_COLORS[c.model]} fillOpacity={0.12} strokeWidth={1.5} />
                  ))}
                  <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* Bar comparison */}
            <div className="card">
              <div className="card-header"><span className="card-title">Metric Breakdown</span></div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="metric" stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 10 }} />
                  <YAxis stroke="var(--text3)" tick={{ fontFamily: "var(--font-mono)", fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 6, fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  {comparison.map((c) => (
                    <Bar key={c.model} dataKey={c.model} fill={MODEL_COLORS[c.model]} radius={[2, 2, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
