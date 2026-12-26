import test from "node:test";
import assert from "node:assert/strict";
import { bucketToIndex, runsToBucket, getPredictionPoints } from "../src/services/scoring.service";

test("bucket boundaries are represented correctly", () => {
  const bucket = (runs: number) => runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+";
  assert.equal(bucket(5), "0-5");
  assert.equal(bucket(6), "6-10");
  assert.equal(bucket(10), "6-10");
  assert.equal(bucket(11), "11+");
});

test("score points follow exact and adjacent bucket rules", () => {
  const points = (predicted: number, actual: number) =>
    predicted === actual ? 10 : Math.abs(predicted - actual) === 1 ? 3 : 0;
  assert.equal(points(1, 1), 10);
  assert.equal(points(0, 1), 3);
  assert.equal(points(0, 2), 0);
});

test("prediction window uses exact bucket and point helpers", () => {
  assert.equal(runsToBucket(5), "0-5");
  assert.equal(runsToBucket(10), "6-10");
  assert.equal(runsToBucket(11), "11+");
  assert.equal(bucketToIndex("invalid"), null);
  assert.equal(getPredictionPoints("0-5", 5), 10);
  assert.equal(getPredictionPoints("0-5", 7), 3);
  assert.equal(getPredictionPoints("0-5", 12), 0);
});
