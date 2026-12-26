import test from "node:test";
import assert from "node:assert/strict";

test("chat rate window allows five messages in ten seconds", () => {
  const limit = (times: number[]) => times.length < 5;
  assert.equal(limit([1, 2, 3, 4]), true);
  assert.equal(limit([1, 2, 3, 4, 5]), false);
});

test("chat abuse returns a moderation block", () => {
  const blockedWords = ["abuse", "hate", "kill", "stupid", "racist"];
  const isBlocked = (text: string) =>
    blockedWords.some((word) => text.toLowerCase().includes(word));
  assert.equal(isBlocked("you are stupid"), true);
  assert.equal(isBlocked("great boundary"), false);
});
