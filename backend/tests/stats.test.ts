import test from "node:test";
import assert from "node:assert/strict";
import { formatOvers, formatRunRate } from "../src/services/stats.service";

test("overs use legal deliveries only", () => {
  assert.equal(formatOvers(0), "0.0");
  assert.equal(formatOvers(5), "0.5");
  assert.equal(formatOvers(6), "1.0");
  assert.equal(formatOvers(7), "1.1");
});

test("run rate uses legal balls", () => {
  assert.equal(formatRunRate(12, 6), "12.00");
  assert.equal(formatRunRate(7, 11), "3.82");
  assert.equal(formatRunRate(0, 0), "0.00");
});
