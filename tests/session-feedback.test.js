import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pauseWorkout,
  resumeWorkout,
  finishWorkout,
  mergeBackup,
  openWorkoutEdit,
} from "../features/journal.js";
import {
  initialiseCategories,
  exerciseLibrary,
  saveExercise,
  deleteExercise,
  categoryFor,
  deleteCategory,
} from "../models/categories.js";
import { newWorkout, validateBackup } from "../models/workout.js";
import { workoutView } from "../ui/workout.js";
import { workoutDetail } from "../ui/history.js";

function gym() {
  return {
    ...newWorkout(),
    startedAt: 1000,
    exercises: [
      {
        id: "curl",
        name: "Seated Leg Curl",
        group: "abs",
        warmup: { kg: 15, reps: 12 },
        machineConfig: "Seat 3, ankle pad 2",
        sets: [{ kg: 30, reps: 12, done: true }],
      },
    ],
  };
}

test("paused sessions survive reload, switching drafts and backup; elapsed time excludes the pause", () => {
  const state = { workouts: [], active: gym() };
  const firstId = state.active.id;
  pauseWorkout(state, 61000);
  const reloaded = JSON.parse(JSON.stringify(state));
  reloaded.active = gym();
  const secondId = reloaded.active.id;
  reloaded.active.exercises[0].warmup.reps = "";
  assert.equal(resumeWorkout(reloaded, firstId, 121000), true);
  assert.equal(reloaded.pausedWorkouts[0].id, secondId);
  assert.equal(
    reloaded.active.exercises[0].machineConfig,
    "Seat 3, ankle pad 2",
  );
  assert.equal(finishWorkout(reloaded.active, 181000).elapsedSeconds, 120);
  assert.equal(resumeWorkout(reloaded, "missing"), false);
  const backup = { app: "repanda", version: 1, ...reloaded };
  assert.equal(validateBackup(backup), backup);
  const merged = mergeBackup({ workouts: [], active: null }, backup).state;
  assert.equal(merged.pausedWorkouts.length, 1);
  assert.equal(mergeBackup(merged, backup).state.pausedWorkouts.length, 1);
  assert.match(
    workoutView(null, [], false, merged.pausedWorkouts),
    /Resume a workout/,
  );
});

test("editing history pauses a live session without losing its sets", () => {
  const active = gym();
  const state = { workouts: [], active };
  const record = { ...gym(), id: "old", date: "2026-12-01" };
  openWorkoutEdit(state, record);
  assert.equal(state.active.id, "old");
  assert.deepEqual(state.pausedWorkouts[0].exercises, active.exercises);
});

test("exercise library deduplicates case variants and supports rename, reclassification and removal", () => {
  const first = gym(),
    second = gym();
  second.exercises[0].name = "Seated leg curl";
  const state = initialiseCategories({
    workouts: [first, second],
    active: gym(),
  });
  assert.equal(
    exerciseLibrary(state).filter((e) => /seated leg curl/i.test(e.name))
      .length,
    1,
  );
  assert.equal(first.exercises[0].name, "Seated leg curl");
  state.pausedWorkouts = [gym()];
  state.editDrafts = [{ ...gym(), editing: true }];
  saveExercise(state, "Seated leg curl", "legs", "Seated leg curl");
  for (const w of [
    ...state.workouts,
    ...state.pausedWorkouts,
    ...state.editDrafts,
    state.active,
  ])
    assert.equal(w.exercises[0].group, "legs");
  assert.equal(categoryFor(state, "Seated leg curl", "abs"), "legs");
  saveExercise(state, "My leg curl", "legs", "Seated leg curl");
  assert.equal(first.exercises[0].name, "My leg curl");
  assert.equal(first.exercises[0].sets[0].kg, 30);
  assert.ok(!exerciseLibrary(state).some((e) => e.name === "Seated leg curl"));
  deleteExercise(state, "My leg curl");
  assert.ok(!exerciseLibrary(state).some((e) => e.name === "My leg curl"));
  assert.equal(first.exercises[0].sets.length, 1);
  saveExercise(state, "My leg curl", "legs");
  deleteCategory(state, "legs", "arms");
  assert.equal(
    exerciseLibrary(state).find((e) => e.name === "My leg curl").group,
    "arms",
  );
});

test("warm-up last-time values and machine settings remain visible and round-trip through history and backup", () => {
  const previous = { ...gym(), date: "2026-12-01" };
  const current = gym();
  current.exercises[0].group = "legs";
  const html = workoutView(current, [previous], false);
  assert.match(html, /15 x 12/);
  assert.match(html, /data-machine-config/);
  assert.match(html, /Seat 3, ankle pad 2/);
  const finished = finishWorkout(current);
  assert.match(workoutDetail(finished), /Machine configuration: Seat 3/);
  assert.match(workoutDetail(finished), /15 kg x 12 reps/);
  assert.ok(
    validateBackup({
      app: "repanda",
      version: 1,
      workouts: [finished],
      active: null,
    }),
  );
  current.exercises[0].machineConfig = { invalid: true };
  assert.throws(() =>
    validateBackup({
      app: "repanda",
      version: 1,
      workouts: [current],
      active: null,
    }),
  );
});
