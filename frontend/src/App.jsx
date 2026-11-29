import React, { lazy, Suspense, useEffect, useState } from "react";
import Dashboard from "./pages/Dashboard";
import "./App.css";

const RunDetail = lazy(() => import("./pages/RunDetail"));
const Compare = lazy(() => import("./pages/Compare"));

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const runId = hash.match(/^#\/runs\/([\w-]+)$/)?.[1];
  const page = runId ? "detail" : hash === "#/compare" ? "compare" : "dashboard";

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand">
          <span className="brand-icon">⬡</span>
          <span className="brand-name">EvalHarness</span>
          <span className="brand-sub">Price Forecasting</span>
        </div>
        <div className="nav-links">
          <a href="#/" aria-current={page === "dashboard" ? "page" : undefined}>Dashboard</a>
          <a href="#/compare" aria-current={page === "compare" ? "page" : undefined}>Compare Models</a>
        </div>
      </nav>
      <main className="main-content">
        <Suspense fallback={<div className="empty-state">Loading…</div>}>
          {page === "dashboard" && <Dashboard onViewRun={id => { window.location.hash = `/runs/${id}`; }} />}
          {page === "detail" && <RunDetail key={runId} runId={runId} onBack={() => { window.location.hash = "/"; }} />}
          {page === "compare" && <Compare />}
        </Suspense>
      </main>
    </div>
  );
}
