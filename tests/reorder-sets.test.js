import { test } from "node:test";
import assert from "node:assert/strict";
import { reorderSets } from "../features/reorder-sets.js";

test("reordering includes the warm-up and preserves all entered weights and reps", () => {
  const exercise = {
    warmup: { kg: 10, reps: 12 },
    sets: [
      { kg: 40, reps: 10, done: true },
      { kg: 20, reps: 12, done: true },
    ],
  };
  assert.equal(reorderSets(exercise, 2, 0), true);
  assert.deepEqual(exercise.warmup, { kg: 20, reps: 12 });
  assert.deepEqual(
    exercise.sets.map((s) => s.kg),
    [10, 40],
  );
  assert.equal(reorderSets(exercise, 1, 2), true);
  assert.deepEqual(
    exercise.sets.map((s) => s.kg),
    [40, 10],
  );
  const before = structuredClone(exercise);
  assert.equal(reorderSets(exercise, 0, -1), false);
  assert.deepEqual(exercise, before);
});

test("moving into an empty warm-up keeps a blank working row", () => {
  const exercise = { sets: [{ kg: 5, reps: 12, done: false }] };
  reorderSets(exercise, 1, 0);
  assert.deepEqual(exercise.warmup, { kg: 5, reps: 12 });
  assert.deepEqual(exercise.sets, [{ kg: "", reps: "", done: false }]);
});
