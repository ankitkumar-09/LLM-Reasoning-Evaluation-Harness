import axios from "axios";

const BASE = import.meta.env.REACT_APP_API_URL || "/api";

export const api = {
  // Trigger eval
  runEval: (commodity) => axios.post(`${BASE}/eval/run`, { commodity }),
  runAll: () => axios.post(`${BASE}/eval/run-all`),

  // Results
  getAllRuns: () => axios.get(`${BASE}/results`),
  getLatest: () => axios.get(`${BASE}/results/latest`),
  getRun: (runId) => axios.get(`${BASE}/results/${runId}`),
  deleteRun: (runId) => axios.delete(`${BASE}/results/${runId}`),
  compareModels: (commodity) => axios.get(`${BASE}/results/compare/models?commodity=${commodity}`),
};
