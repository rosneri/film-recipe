import assert from "node:assert/strict";
import { test } from "node:test";
import { holdProblemsOf, holdsOf, laidOut } from "../src/holds.mjs";

const clip = {
  fps: 10,
  frames: 30,
  steps: [
    { name: "the list", frame: 0 },
    { name: "the plant", frame: 10 },
    { name: "watered", frame: 29 },
  ],
  taps: [
    { at: 0.5, x: 0.2, y: 0.3 },
    { at: 2, x: 0.5, y: 0.5 },
  ],
};

test("a wait named by the film holds the picture at that step", () => {
  const { order } = laidOut(clip, { holds: { "the list": 0, "the plant": 1, watered: 0 } }, 4);

  assert.equal(order.length, 40);
  assert.equal(order.filter((frame) => frame === 10).length, 11);
});

test("steps the film leaves out share the rest of the scene", () => {
  assert.deepEqual(holdsOf(clip, { holds: { "the plant": 1 } }, 6), {
    "the list": 1,
    "the plant": 1,
    watered: 1,
  });
});

test("a click moves with the waits before it", () => {
  const { taps, steps } = laidOut(clip, { holds: { "the list": 1, "the plant": 1, watered: 0 } }, 5);

  assert.deepEqual(taps.map((tap) => tap.at), [1.5, 4]);
  assert.deepEqual(steps.map((step) => step.at), [0, 2, 4.9]);
});

test("a shot starts after one step and stops at another", () => {
  const shot = { after: "the list", until: "the plant", holds: { "the plant": 1 } };
  const { order, taps } = laidOut(clip, shot, 2.1);

  assert.equal(order[0], 0);
  assert.equal(order.at(-1), 10);
  assert.equal(order.length, 21);
  assert.equal(taps.length, 1);
});

test("a clip without steps plays as it was filmed", () => {
  const plain = { fps: 10, frames: 3, taps: [{ at: 0.1, x: 0, y: 0 }] };

  assert.deepEqual(laidOut(plain, {}, 1), { order: [0, 1, 2], taps: plain.taps, steps: [] });
  assert.deepEqual(holdProblemsOf(plain, {}, 1), []);
});

test("a step that was never recorded, and waits that don't fit, are problems", () => {
  assert.deepEqual(holdProblemsOf(clip, { clip: "plant", holds: { wilted: 1 } }, 9), [
    'plant has no step "wilted"',
  ]);
  assert.match(holdProblemsOf(clip, { clip: "plant" }, 3)[0], /needs 4.8 s with its waits, has 3/);
});
