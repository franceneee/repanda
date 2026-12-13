import { test } from "node:test";
import assert from "node:assert/strict";
import { correctHighRowBaseWeight } from "../models/weight-corrections.js";

test("high row correction includes base once and leaves base-only warm-up and other rows intact", () => {
  const exercise = (name, warmup, weights) => ({
    name,
    warmup: { kg: warmup, reps: 12 },
    sets: weights.map((kg) => ({ kg, reps: 12, done: true })),
  });
  const state = {
    workouts: [
      {
        notes: "",
        exercises: [
          exercise("Iso-lateral High Row", 0.9, [10, 15]),
          exercise("Isolateral high row", 5, [10]),
          exercise("Isolateral row", 10, [15]),
        ],
      },
    ],
    active: null,
  };
  assert.equal(correctHighRowBaseWeight(state), true);
  const [first, second, other] = state.workouts[0].exercises;
  assert.equal(first.warmup.kg, 0.9);
  assert.deepEqual(
    first.sets.map((s) => s.kg),
    [10.9, 15.9],
  );
  assert.equal(second.warmup.kg, 5.9);
  assert.equal(other.sets[0].kg, 15);
  assert.equal(correctHighRowBaseWeight(state), false);
  assert.equal(first.sets[0].kg, 10.9);
});
