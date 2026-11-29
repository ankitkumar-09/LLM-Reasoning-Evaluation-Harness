import React, { useState, useEffect, useCallback, useRef } from "react";
import { api } from "../api";

const COMMODITY_COLORS = {
  onion: "#f59e0b",
  potato: "#10b981",
  pulse: "#8b5cf6",
};

const COMMODITY_EMOJI = { onion: "🧅", potato: "🥔", pulse: "🫘" };

function Toast({ msg, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);
  return <div role="status" className={`toast ${type}`}>{msg}</div>;
}

export default function Dashboard({ onViewRun }) {
  const [runs, setRuns] = useState([]);
  const [latest, setLatest] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const requestNumber = useRef(0);
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState(null);
  const [selectedCommodity, setSelectedCommodity] = useState("onion");

  const showToast = (msg, type = "success") => setToast({ msg, type });

  const fetchData = useCallback(async () => {
    const current = ++requestNumber.current;
    try {
      const [runsRes, latestRes] = await Promise.all([api.getAllRuns(), api.getLatest()]);
      if (current !== requestNumber.current) return;
      setRuns(runsRes.data);
      setLatest(latestRes.data);
      setLoadError(false);
    } catch {
      if (current === requestNumber.current) setLoadError(true);
    } finally {
      if (current === requestNumber.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    return () => { requestNumber.current++; };
  }, [fetchData]);

  const handleRunSingle = async () => {
    setRunning(true);
    try {
      await api.runEval(selectedCommodity);
      showToast(`✓ Eval for ${selectedCommodity} complete`);
      await fetchData();
    } catch {
      showToast("Eval failed", "error");
    } finally {
      setRunning(false);
    }
  };

  const handleRunAll = async () => {
    setRunning(true);
    try {
      await api.runAll();
      showToast("✓ All 3 commodity evals complete");
    } catch (error) {
      const saved = error.response?.data?.runs?.map(run => run.commodity);
      showToast(saved?.length ? `Batch interrupted. Saved: ${saved.join(", ")}.` : "Batch eval failed", "error");
    } finally {
      await fetchData();
      setRunning(false);
    }
  };

  const handleDelete = async (e, runId) => {
    e.stopPropagation();
    try {
      await api.deleteRun(runId);
      showToast("Run deleted");
    } catch (error) {
      showToast(error.response?.status === 404 ? "Run already deleted" : "Delete failed", "error");
    } finally {
      await fetchData();
    }
  };

  const fmtDate = (d) =>
    new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 600, color: "var(--text)", marginBottom: 4 }}>
          Evaluation Harness
        </h1>
        <p style={{ color: "var(--text3)", fontSize: 13 }}>
          Compare four simulated forecasting models on synthetic commodity prices.
        </p>
      </div>

      {/* Trigger controls */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <span className="card-title">Run Evaluation</span>
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <select aria-label="Commodity" value={selectedCommodity} onChange={(e) => setSelectedCommodity(e.target.value)}>
            <option value="onion">🧅 Onion</option>
            <option value="potato">🥔 Potato</option>
            <option value="pulse">🫘 Pulse</option>
          </select>
          <button className="btn btn-primary" onClick={handleRunSingle} disabled={running}>
            {running ? <span className="spinner" style={{ width: 14, height: 14 }} /> : "▶"} Run Single
          </button>
          <button className="btn btn-secondary" onClick={handleRunAll} disabled={running}>
            {running ? <span className="spinner" style={{ width: 14, height: 14 }} /> : "⬡"} Run All Commodities
          </button>
        </div>
      </div>

      {/* Latest snapshot cards */}
      {loadError && (
        <div role="alert" className="card" style={{ marginBottom: 24 }}>
          Could not load evaluation history. <button className="btn btn-secondary" onClick={fetchData}>Retry</button>
        </div>
      )}
      {!loadError && <>
        <div className="section-title">Latest Snapshot</div>
        <div className="snapshot-grid">
          {["onion", "potato", "pulse"].map((c) => {
            const run = latest[c];
            const color = COMMODITY_COLORS[c];
            return (
              <div key={c} className="card" style={{ borderTop: `2px solid ${color}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                      {COMMODITY_EMOJI[c]} {c}
                    </div>
                  </div>
                </div>
                {run ? (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                      {[
                        { label: "Best Model", val: run.bestModel },
                        { label: "Test points", val: run.datasetInfo?.testRows },
                      ].map(({ label, val }) => (
                        <div key={label}>
                          <div style={{ fontSize: 10, color: "var(--text3)", fontFamily: "var(--font-mono)", marginBottom: 2 }}>{label}</div>
                          <div style={{ fontSize: 13, fontFamily: "var(--font-mono)", color, fontWeight: 600 }}>{val}</div>
                        </div>
                      ))}
                    </div>
                    {/* Show best model metrics */}
                    {(() => {
                      const best = run.results?.find((r) => r.modelName === run.bestModel);
                      if (!best) return null;
                      return (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                          {[["RMSE", best.metrics.rmse], ["MAPE", `${best.metrics.mape}%`], ["R²", best.metrics.r2], ["MAE", best.metrics.mae]].map(([k, v]) => (
                            <div key={k} style={{ background: "var(--bg3)", borderRadius: 4, padding: "6px 10px" }}>
                              <div style={{ fontSize: 9, color: "var(--text3)", fontFamily: "var(--font-mono)" }}>{k}</div>
                              <div style={{ fontSize: 13, fontFamily: "var(--font-mono)", color: "var(--text)" }}>{v}</div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                    <button className="btn btn-ghost" style={{ marginTop: 10, width: "100%", justifyContent: "center" }}
                      onClick={() => onViewRun(run.runId)}>
                      View Details →
                    </button>
                  </>
                ) : (
                  <div style={{ color: "var(--text3)", fontFamily: "var(--font-mono)", fontSize: 12, padding: "12px 0" }}>
                    {loading ? "Loading…" : "No runs yet — trigger an eval above"}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Run history table */}
        <div className="section-title">Run History</div>
        <div className="card table-scroll" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: 32, textAlign: "center" }}><span className="spinner" /></div>
          ) : runs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📭</div>
              No evaluation runs yet. Trigger one above.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Run ID</th>
                  <th>Commodity</th>
                  <th>Best Model</th>
                  <th>RMSE</th>
                  <th>R²</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const best = run.results?.find((r) => r.modelName === run.bestModel);
                  const c = run.datasetInfo?.commodity;
                  return (
                    <tr key={run.runId} style={{ cursor: "pointer" }} onClick={() => onViewRun(run.runId)}>
                      <td style={{ color: "var(--text)", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        <button className="run-link" title={run.runId} onClick={(e) => { e.stopPropagation(); onViewRun(run.runId); }}>
                          {run.runId}
                        </button>
                      </td>
                      <td>
                        <span className="badge" style={{ background: `${COMMODITY_COLORS[c]}22`, color: COMMODITY_COLORS[c] }}>
                          {COMMODITY_EMOJI[c]} {c}
                        </span>
                      </td>
                      <td style={{ color: "var(--text)" }}>{run.bestModel}</td>
                      <td style={{ color: "var(--amber)" }}>{best?.metrics?.rmse ?? "—"}</td>
                      <td style={{ color: "var(--green)" }}>{best?.metrics?.r2 ?? "—"}</td>
                      <td>{fmtDate(run.triggeredAt)}</td>
                      <td>
                        <button className="btn btn-danger" style={{ padding: "4px 10px", fontSize: 11 }}
                          aria-label={`Delete ${run.runId}`} onClick={(e) => handleDelete(e, run.runId)}>
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </>}

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
