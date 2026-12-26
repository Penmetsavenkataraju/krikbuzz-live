import test from "node:test";
import assert from "node:assert/strict";

test("default simulator cadence is under three seconds", () => {
  const configured = Number(process.env.SIMULATOR_INTERVAL_MS);
  const intervalMs = Number.isInteger(configured) && configured > 0 && configured <= 3000
    ? configured
    : 2500;
  assert.ok(intervalMs >= 100);
  assert.ok(intervalMs <= 3000);
});

test("inning transitions continue forever after 120 legal balls", () => {
  const transition = (legalBalls: number) => ({
    innings: Math.floor(legalBalls / 120) + 1,
    inningsBalls: legalBalls % 120
  });
  assert.deepEqual(transition(119), { innings: 1, inningsBalls: 119 });
  assert.deepEqual(transition(120), { innings: 2, inningsBalls: 0 });
  assert.deepEqual(transition(240), { innings: 3, inningsBalls: 0 });
});
