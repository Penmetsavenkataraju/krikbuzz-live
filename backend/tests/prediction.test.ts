import test from "node:test";
import assert from "node:assert/strict";

test("predictions are open exactly before an over starts", () => {
  const openOver = (legalBalls: number) => ({
    open: legalBalls % 6 === 0,
    over: Math.floor(legalBalls / 6) + 1
  });
  assert.deepEqual(openOver(0), { open: true, over: 1 });
  assert.deepEqual(openOver(6), { open: true, over: 2 });
  assert.deepEqual(openOver(7), { open: false, over: 2 });
});
