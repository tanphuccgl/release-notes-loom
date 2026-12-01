"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { PolarLicense } = require("../src/license.js");

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
}

function response(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

test("activation validates product, activates, caches, then deactivates", async () => {
  const calls = [];
  const fetchMock = async (url, options) => {
    const action = url.split("/").pop();
    const body = JSON.parse(options.body);
    calls.push({ action, body });
    if (action === "activate") return response({ id: "activation-1" });
    if (action === "deactivate") return response(null, 204);
    return response({ status: "granted", organization_id: "org", benefit_id: "benefit", expires_at: null });
  };
  const license = new PolarLicense({ organizationId: "org", benefitId: "benefit" }, storage(), fetchMock);
  await license.activate("license-fixture");
  assert.equal(await license.isPro(), true);
  assert.deepEqual(calls.map((call) => call.action), ["validate", "activate", "validate"]);
  assert.equal(calls[0].body.organization_id, "org");
  assert.equal(calls[0].body.benefit_id, "benefit");
  await license.deactivate();
  assert.equal(await license.isPro(), false);
  assert.equal(calls.at(-1).action, "deactivate");
});

test("rejects a granted license for another benefit", async () => {
  const license = new PolarLicense({ organizationId: "org", benefitId: "expected" }, storage(), async () =>
    response({ status: "granted", organization_id: "org", benefit_id: "foreign", expires_at: null }));
  await assert.rejects(() => license.activate("license-fixture"), /another product/);
});

