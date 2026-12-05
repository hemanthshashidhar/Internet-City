import assert from "node:assert/strict";
import test from "node:test";
import { applyFrame } from "../internet_city/static/inventory.js";
const index = new Map();
const base = {
  seq: 4,
  version: 1,
  snapshot: true,
  up: [{ id: "A", app: "<untrusted>" }],
  gone: [],
};
test("snapshots, idempotent deltas and ordering", () => {
  const initial = applyFrame(index, -1, base);
  assert.equal(initial.rows[0].app, "<untrusted>");
  const next = {
    ...base,
    snapshot: false,
    seq: 5,
    up: [{ id: "B" }],
    gone: ["A"],
  };
  assert.deepEqual(applyFrame(index, 4, next).rows, [{ id: "B" }]);
  assert.equal(applyFrame(index, 5, next), null);
  assert.equal(applyFrame(index, 7, next), null);
  assert.throws(() => applyFrame(index, 2, next), /gap/);
  assert.equal(applyFrame(index, 5, base).rows.length, 1);
  assert.deepEqual([...index.keys()], ["A"]);
  assert.throws(() => applyFrame(index, 4, { ...next, version: 17 }));
});
