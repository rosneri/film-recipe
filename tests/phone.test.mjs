import assert from "node:assert/strict";
import { test } from "node:test";
import { marksOf } from "../src/phone.mjs";

test("a phone run's clicks and steps move to where the clip starts", () => {
  const marks = {
    taps: [{ at: 1, x: 0.1, y: 0.1 }, { at: 4, x: 0.5, y: 0.5 }],
    steps: [{ name: "home", at: 2 }, { name: "the song", at: 9 }],
  };

  assert.deepEqual(marksOf(marks, { from: 2, fps: 30, frames: 150 }), {
    taps: [{ at: 2, x: 0.5, y: 0.5 }],
    steps: [{ name: "home", frame: 0 }],
  });
});
