import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lastExercise,
  pace,
  validateBackup,
  validateWorkout,
} from "../models/workout.js";
const workout = (date, sets = [{ kg: 60, reps: 12, done: true }]) => ({
  id: date,
  type: "gym",
  title: "Gym workout",
  notes: "",
  date,
  exercises: [{ id: "e", name: "Leg press", sets }],
});
test("previous session uses newest earlier completed workout, excluding same date and future sessions", () => {
  const history = [
    workout("2026-12-04"),
    workout("2026-12-11"),
    workout("2026-12-12"),
    workout("2026-12-08", [{ kg: 70, reps: 10, done: false }]),
  ];
  assert.equal(
    lastExercise(
      history,
      " leg PRESS ",
      new Date("2026-12-11T00:00:00").getTime(),
    ).date,
    "2026-12-04",
  );
});
test("pace rounds through minute boundary and handles empty values", () => {
  assert.equal(pace(2.4, 18), "7:30");
  assert.equal(pace(1, 5.999), "6:00");
  assert.equal(pace(0, 18), "—");
});
test("backup validation rejects corruption and duplicate IDs before mutation", () => {
  const valid = {
    app: "repanda",
    version: 1,
    workouts: [workout("2026-12-04")],
    active: null,
  };
  assert.equal(validateBackup(valid), valid);
  assert.throws(() =>
    validateBackup({ ...valid, workouts: [{}, valid.workouts[0]] }),
  );
  assert.throws(() =>
    validateBackup({
      ...valid,
      workouts: [...valid.workouts, ...valid.workouts],
    }),
  );
  assert.throws(() => validateBackup({ ...valid, version: 2 }));
});
test("completed sets require entered weight and positive whole reps", () => {
  assert.equal(
    validateWorkout(workout("2026-12-04", [{ kg: 0, reps: 12, done: true }])),
    true,
  );
  for (const set of [
    { kg: "", reps: 12, done: true },
    { kg: -1, reps: 12, done: true },
    { kg: 60, reps: 1.5, done: true },
  ])
    assert.equal(validateWorkout(workout("2026-12-04", [set])), false);
});
