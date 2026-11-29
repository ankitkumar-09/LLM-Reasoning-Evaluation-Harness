# LLM Evaluation Harness — Commodity Price Forecasting

Compare simulated forecasts for onion, potato, and pulse prices. Each run generates 30 synthetic test prices, simulates predictions and training times for four model profiles, and saves the results in MongoDB. The dashboard ranks the profiles by RMSE and lets you inspect or compare past runs.

---

## Project Structure

```
llm-eval-harness/
├── backend/
│   ├── server.js              # Express entry point
│   ├── models/EvalRun.js      # Mongoose schema
│   ├── routes/
│   │   ├── eval.js            # POST /api/eval/run, /run-all
│   │   └── results.js         # GET /api/results, /:runId, /compare/models
│   └── utils/evalEngine.js    # Core evaluation logic (model simulation)
└── frontend/
    └── src/
        ├── App.jsx            # Root layout + routing
        ├── App.css            # Global styles
        ├── api.js             # Axios API helpers
        └── pages/
            ├── Dashboard.jsx  # Run history + trigger controls
            ├── RunDetail.jsx  # Full run view with charts
            └── Compare.jsx    # Aggregate model comparison
```

---

## Setup

### Prerequisites

- Node.js 18.20+, 20 LTS, or 22+ with npm
- MongoDB running locally (`mongod`) or a MongoDB Atlas URI

### Backend

```bash
cd backend
npm ci
cp .env.example .env
# Set MONGO_URI in .env to use a different database.
npm run dev
# Runs on http://localhost:5000
```

### Frontend

In a second terminal, start from the project root.

```bash
cd frontend
npm ci
npm start
# Runs on http://localhost:3000
```

The development server forwards `/api` to port 5000. For a separately hosted API or a different backend port, set `REACT_APP_API_URL` in `frontend/.env.local` to the full API base, including `/api`, before starting or building the frontend.

### Production build

With dependencies installed and MongoDB running, run these commands from the project root. Express serves the built dashboard and the API together at `http://localhost:5000`.

```bash
npm --prefix frontend run build
npm --prefix backend start
```

### Tests

Run `npm --prefix backend test` for the evaluation and offline health checks. To include database integration, supply a MongoDB test server where the suite can create and remove its own uniquely named database.

```bash
TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm --prefix backend test
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Database readiness |
| POST | `/api/eval/run` | Run eval for one commodity `{ commodity: "onion" }` |
| POST | `/api/eval/run-all` | Run eval for all 3 commodities |
| GET | `/api/results` | Up to 50 run summaries, newest first |
| GET | `/api/results/latest` | Latest run per commodity |
| GET | `/api/results/:runId` | Full run detail with predictions |
| DELETE | `/api/results/:runId` | Delete a run |
| GET | `/api/results/compare/models?commodity=onion` | Mean metrics across up to 10 latest completed runs for the commodity |

---

## Simulated model profiles

| Model | Prediction noise standard deviation | Profile |
|-------|-------------|-------|
| LinearRegression | ~4.5 | Baseline |
| RandomForest | ~2.8 | Ensemble |
| XGBoost | ~2.2 | Gradient boosting |
| LSTM | ~1.9 | Sequential learning |

---

## Extending to Real Models

To use trained models, keep the exports in `backend/utils/evalEngine.js` and replace the body of `runEvaluation` with a call to your inference script. Both evaluation endpoints accept an asynchronous result.

```javascript
const { execFile } = require("child_process");

function runEvaluation(commodity) {
  return new Promise((resolve, reject) => {
    execFile("python3", [require("node:path").join(__dirname, "../scripts/run_eval.py"), "--commodity", commodity], (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  }).then(JSON.parse);
}
```

The script at `backend/scripts/run_eval.py` must emit a complete run matching `backend/models/EvalRun.js`, including the run ID, timestamps, dataset information, per-model predictions, actuals, metrics, and the winning model.

---

## Tech Stack

- **Backend:** Node.js, Express.js, MongoDB, Mongoose
- **Frontend:** React.js, Vite, Recharts, Axios
- **Styling:** IBM Plex Mono/Sans, CSS variables, dark industrial theme
