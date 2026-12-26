import test from "node:test";
import assert from "node:assert/strict";
import { generateBallCommentary, generateInningsHighlights } from "../src/services/ai.service";

test("ball commentary is generated from stored ball fields", () => {
  const text = generateBallCommentary({
    striker: "Virat Kohli",
    bowler: "Pat Cummins",
    runs: 6,
    wicket: 0
  });
  assert.match(text, /SIX/);
  assert.match(text, /Virat Kohli/);
  assert.match(text, /Pat Cummins/);
});

test("wicket commentary is grounded in the ball outcome", () => {
  const text = generateBallCommentary({
    striker: "Rohit Sharma",
    bowler: "Mitchell Starc",
    runs: 0,
    wicket: 1
  });

  test("innings summary contains exactly three grounded highlights", () => {
    const highlights = generateInningsHighlights({
      innings: 1,
      runs: 120,
      wickets: 4,
      topScorer: { name: "Virat Kohli", runs: 45 },
      boundaries: 12
    });
    assert.equal(highlights.length, 3);
    assert.match(highlights[0], /120\/4/);
    assert.match(highlights[1], /Virat Kohli.*45/);
    assert.match(highlights[2], /12 boundaries/);
  });
  assert.match(text, /Wicket/);
  assert.match(text, /Rohit Sharma/);
  assert.match(text, /Mitchell Starc/);
});
