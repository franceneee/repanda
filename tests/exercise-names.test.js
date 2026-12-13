import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canonicalExerciseName,
  combineExerciseAliases,
} from "../models/exercise-names.js";
import { lastExercise } from "../models/workout.js";

test("aliases share prior-session lookup without losing sets or warm-ups", () => {
  const exercise = (name, kg) => ({
    id: name,
    name,
    warmup: { kg: 14, reps: 12 },
    sets: [{ kg, reps: 12, done: true }],
  });
  const state = {
    workouts: [
      {
        type: "gym",
        date: "2026-12-01",
        exercises: [exercise("abductions", 32), exercise("adductions", 27)],
      },
      {
        type: "gym",
        date: "2026-12-03",
        exercises: [exercise("Hip abduction", 36)],
      },
    ],
    active: { exercises: [exercise("Adduction", 14)] },
    exerciseGroups: { abductions: "legs" },
  };
  const before = structuredClone(state);
  assert.equal(combineExerciseAliases(state), true);
  assert.equal(
    lastExercise(state.workouts, "Hip abduction").date,
    "2026-12-03",
  );
  assert.equal(state.workouts[0].exercises[1].name, "Hip adduction");
  assert.equal(state.active.exercises[0].name, "Hip adduction");
  assert.deepEqual(
    state.workouts[0].exercises[0].sets,
    before.workouts[0].exercises[0].sets,
  );
  assert.deepEqual(
    state.workouts[0].exercises[0].warmup,
    before.workouts[0].exercises[0].warmup,
  );
  assert.equal(state.exerciseGroups["hip abduction"], "legs");
  assert.equal(combineExerciseAliases(state), false);
  assert.equal(
    canonicalExerciseName("Shoulder abduction"),
    "Shoulder abduction",
  );
});
