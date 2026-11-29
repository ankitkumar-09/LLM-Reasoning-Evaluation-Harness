const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const mongoose = require("mongoose");
const app = require("../server");

async function serve(t) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeIdleConnections();
  }));
  return `http://127.0.0.1:${server.address().port}/api`;
}

test("health and data endpoints report unavailable storage", async t => {
  const base = await serve(t);
  assert.equal((await fetch(base + "/health")).status, 503);
  assert.equal((await fetch(base + "/results")).status, 503);
});

test("evaluation and result endpoints persist and compare runs", {
  skip: !process.env.TEST_MONGO_URI && "Set TEST_MONGO_URI to run against MongoDB",
}, async t => {
  const dbName = "eval_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(process.env.TEST_MONGO_URI, { dbName, serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  const base = await serve(t);
  const get = path => fetch(base + path);
  const post = (path, body) => fetch(base + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const compare = "/results/compare/models?commodity=";

  assert.equal((await get("/health")).status, 200);
  assert.deepEqual(await (await get(compare + "onion")).json(), { commodity: "onion", comparison: [] });
  assert.equal((await post("/eval/run", { commodity: "unknown" })).status, 400);
  assert.equal((await post("/eval/run", {})).status, 400);
  assert.equal((await get(compare + "unknown")).status, 400);

  const batch = await post("/eval/run-all");
  assert.equal(batch.status, 201);
  assert.deepEqual((await batch.json()).runs.map(r => r.commodity), ["onion", "potato", "pulse"]);
  const responses = await Promise.all(Array.from({ length: 12 }, () => post("/eval/run", { commodity: "onion" })));
  assert.ok(responses.every(r => r.status === 201));

  const runs = await (await get("/results")).json();
  assert.equal(runs.length, 15);
  assert.equal(new Set(runs.map(r => r.runId)).size, 15);
  const onions = runs.filter(r => r.datasetInfo.commodity === "onion");
  assert.ok(!("predictions" in onions[0].results[0]));
  const path = "/results/" + onions[0].runId;
  const detail = await (await get(path)).json();
  assert.equal(detail.results[0].predictions.length, detail.datasetInfo.testRows);
  assert.equal((await (await get("/results/latest")).json()).onion.runId, detail.runId);

  const { comparison } = await (await get(compare + "onion")).json();
  assert.equal(comparison.length, 4);
  for (const row of comparison) {
    assert.equal(row.runsIncluded, 10);
    const sum = onions.slice(0, 10).reduce((acc, run) => {
      return acc + run.results.find(r => r.modelName === row.model).metrics.rmse;
    }, 0);
    assert.equal(row.avgRMSE, Number((sum / 10).toFixed(3)));
  }
  assert.equal((await fetch(base + path, { method: "DELETE" })).status, 200);
  assert.equal((await get(path)).status, 404);
  assert.equal((await fetch(base + path, { method: "DELETE" })).status, 404);
  assert.equal((await (await get("/results/latest")).json()).onion.runId, onions[1].runId);
});
