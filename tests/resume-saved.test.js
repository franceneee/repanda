import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newWorkout,
  today,
  validRestSeconds,
  validateBackup,
} from "../models/workout.js";
import {
  resumeSavedWorkout,
  canResumeSavedWorkout,
  finishWorkout,
  pauseWorkout,
  resumeWorkout,
  mergeBackup,
} from "../features/journal.js";
import { workoutView } from "../ui/workout.js";
import { historyRows } from "../ui/history.js";

const saved = () => ({
  ...newWorkout(),
  id: "saved-gym",
  date: "1970-01-01",
  startedAt: 1000,
  finishedAt: 61000,
  elapsedSeconds: 60,
  exercises: [
    {
      id: "curl",
      name: "Leg curl",
      warmup: { kg: 10, reps: 12 },
      machineConfig: "Seat 2",
      sets: [{ kg: 20, reps: 12, done: true }],
    },
  ],
});

test("resume a saved gym session preserves its identity, original snapshot and recorded time", () => {
  const record = saved();
  const original = structuredClone(record);
  const state = { workouts: [record], active: newWorkout() };
  const otherId = state.active.id;
  assert.equal(resumeSavedWorkout(state, record, 301000), true);
  assert.equal(state.pausedWorkouts[0].id, otherId);
  assert.equal(state.active.id, record.id);
  assert.deepEqual(state.active.exercises, record.exercises);
  state.active.exercises[0].sets.push({ kg: 25, reps: 10, done: true });
  assert.deepEqual(state.workouts[0], original);
  const finished = finishWorkout(state.active, 361000);
  assert.equal(finished.id, record.id);
  assert.equal(finished.elapsedSeconds, 120);
  assert.equal(finished.exercises[0].sets.length, 2);
  assert.equal(finished.resumed, undefined);
  assert.equal(resumeSavedWorkout(state, record, 401000), true);
  assert.equal(state.active.exercises[0].sets.length, 2);
});

test("saved resume keeps editable drafts and can pause again after the initial eligibility window", () => {
  const record = { ...saved(), manual: true };
  const state = {
    workouts: [record],
    active: null,
    editDrafts: [
      { ...structuredClone(record), editing: true, title: "Unsaved title" },
    ],
  };
  resumeSavedWorkout(state, record, 301000);
  assert.equal(state.active.title, "Unsaved title");
  assert.equal(state.active.date, "1970-01-01");
  assert.equal(state.active.manual, false);
  assert.equal(state.editDrafts.length, 0);
  const html = workoutView(state.active, [record], false);
  assert.match(html, /data-action="start-rest"/);
  assert.match(html, /Discard changes/);
  pauseWorkout(state, 331000);
  resumeSavedWorkout(state, record, 631000);
  assert.equal(finishWorkout(state.active, 661000).elapsedSeconds, 120);
  assert.match(
    historyRows([{ ...record, date: today(), finishedAt: Date.now() }]),
    /Resume workout/,
  );
  assert.ok(validateBackup({ app: "repanda", version: 1, ...state }));
});

test("saved resume requires the same local day and no more than five minutes since saving", () => {
  const record = saved();
  assert.equal(canResumeSavedWorkout(record, 361000), true);
  assert.equal(canResumeSavedWorkout(record, 361001), false);
  assert.equal(canResumeSavedWorkout(record, 60000), false);
  assert.equal(
    canResumeSavedWorkout({ ...record, date: "1969-12-31" }, 301000),
    false,
  );
  assert.equal(
    canResumeSavedWorkout({ ...record, finishedAt: undefined }, 301000),
    false,
  );
  const state = { workouts: [record], active: newWorkout() };
  const before = structuredClone(state);
  assert.equal(resumeSavedWorkout(state, record, 361001), false);
  assert.deepEqual(state, before);
  assert.ok(!historyRows([record]).includes('data-action="resume-saved"'));
});
