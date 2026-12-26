export type PredictionBucket = "0-5" | "6-10" | "11+";

export function bucketToIndex(bucket: string): number | null {
  if (bucket === "0-5") return 0;
  if (bucket === "6-10") return 1;
  if (bucket === "11+") return 2;
  return null;
}

export function runsToBucket(runs: number): PredictionBucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function getPredictionPoints(predictedBucket: string, actualRuns: number): number {
  const predicted = bucketToIndex(predictedBucket);
  const actual = bucketToIndex(runsToBucket(actualRuns));
  if (predicted === null || actual === null) return 0;
  if (predicted === actual) return 10;
  return Math.abs(predicted - actual) === 1 ? 3 : 0;
}
