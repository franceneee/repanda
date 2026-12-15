import { test } from "node:test";
import assert from "node:assert/strict";
import {
  finishWorkout,
  openWorkoutEdit,
  repeatWorkout,
  mergeBackup,
} from "../features/journal.js";
import { workoutView } from "../ui/workout.js";
import { historyRows, workoutDetail } from "../ui/history.js";
import {
  newWorkout,
  lastExercise,
  today,
  validateWorkout,
  validateBackup,
  isCompleteSet,
} from "../models/workout.js";

function draft() {
  return {
    ...newWorkout(),
    startedAt: 1000,
    exercises: [
      {
        id: "press",
        name: "Seated leg press",
        sets: [
          { kg: 60, reps: 12, done: true },
          { kg: 60, reps: 10, done: false },
        ],
      },
      {
        id: "row",
        name: "Seated row",
        sets: [{ kg: 20, reps: 12, done: false }],
      },
    ],
  };
}

test("switching workout edits opens the selected date and restores earlier unsaved changes", () => {
  const first = { ...draft(), id: "dec-1", date: "2026-12-01" };
  const second = { ...draft(), id: "dec-3", date: "2026-12-03" };
  const state = { workouts: [first, second], active: null };
  assert.equal(openWorkoutEdit(state, first), true);
  state.active.exercises[0].sets[0].kg = 99;
  assert.equal(openWorkoutEdit(state, second), true);
  assert.equal(state.active.date, "2026-12-03");
  assert.equal(state.workouts[0].exercises[0].sets[0].kg, 60);
  const restored = structuredClone(state);
  openWorkoutEdit(restored, first);
  assert.equal(restored.active.exercises[0].sets[0].kg, 99);
  assert.equal(restored.active.date, "2026-12-01");
  openWorkoutEdit(restored, first);
  assert.equal(restored.active.exercises[0].sets[0].kg, 99);
  state.active = newWorkout();
  const liveId = state.active.id;
  assert.equal(openWorkoutEdit(state, first), true);
  assert.equal(state.pausedWorkouts[0].id, liveId);
});

test("set entry needs no checkbox and recognises entered weight and reps", () => {
  const html = workoutView(draft(), [], false);
  assert.ok(!html.includes('type="checkbox"'));
  assert.ok(!html.includes('data-key="done"'));
  assert.equal(isCompleteSet({ kg: "0", reps: "12" }), true);
  assert.equal(isCompleteSet({ kg: "", reps: "12" }), false);
  assert.equal(isCompleteSet({ kg: "20", reps: "1.5" }), false);
  assert.equal(isCompleteSet({ kg: "20", reps: "" }), false);
});

test("rest controls appear only for live gym sessions without changing workout data", () => {
  const active = draft();
  const original = structuredClone(active);
  assert.ok(
    workoutView(active, [], false).includes('data-action="start-rest"'),
  );
  assert.deepEqual(active, original);
  for (const extra of [
    { manual: true },
    { editing: true },
    { date: "2020-01-01" },
  ]) {
    assert.ok(
      !workoutView({ ...active, ...extra }, [], extra.editing).includes(
        'data-action="start-rest"',
      ),
    );
  }
});

test("manual gym logs omit timers and retain optional warm-up through saving and backup", () => {
  const active = { ...draft(), manual: true, warmup: "Walk <5 minutes>" };
  const html = workoutView(active, [], false);
  assert.ok(!html.includes('id="elapsed"'));
  assert.ok(!html.includes('id="rest-area"'));
  const saved = finishWorkout(active, 61000);
  assert.equal(saved.elapsedSeconds, undefined);
  assert.equal(saved.warmup, active.warmup);
  assert.ok(workoutDetail(saved).includes("Walk &lt;5 minutes&gt;"));
  assert.ok(
    validateBackup({
      app: "repanda",
      version: 1,
      workouts: [saved],
      active: null,
    }),
  );
  assert.equal(validateWorkout({ ...saved, warmup: 123 }), false);
  const repeated = repeatWorkout(saved);
  assert.equal(repeated.manual, false);
  assert.equal(repeated.warmup, "");
});

test("older dates omit timers even for existing drafts", () => {
  const active = { ...draft(), date: "2020-01-01" };
  assert.ok(!workoutView(active, [], false).includes('id="elapsed"'));
  assert.equal(finishWorkout(active).elapsedSeconds, undefined);
});

test("each exercise has an optional warm-up above working sets, excluded from working-set counts", () => {
  const active = draft();
  active.exercises[0].warmup = { kg: "20", reps: "15" };
  const html = workoutView(active, [], false);
  assert.ok(!html.includes('name="warmup"'));
  assert.ok(html.indexOf('data-warmup="kg"') < html.indexOf('data-set="0"'));
  const saved = finishWorkout(active);
  assert.deepEqual(saved.exercises[0].warmup, { kg: "20", reps: "15" });
  assert.equal(saved.exercises[0].sets.length, 1);
  assert.ok(workoutDetail(saved).includes("20 kg x 15 reps"));
  assert.equal(validateWorkout(saved), true);
  active.exercises[0].warmup.reps = "1.5";
  assert.equal(validateWorkout(active), false);
});

test("cardio is a manual log for new, repeated, and edited workouts", () => {
  const active = {
    ...newWorkout("cardio"),
    distance: "2.4",
    duration: "18",
    incline: "5",
  };
  for (const workout of [
    active,
    { ...active, manual: false },
    { ...active, editing: true, elapsedSeconds: 60 },
    repeatWorkout(active),
  ]) {
    const html = workoutView(workout, [], workout.editing);
    assert.ok(!html.includes('id="elapsed"'));
    assert.ok(!html.includes('id="rest-area"'));
    assert.equal(finishWorkout(workout).elapsedSeconds, undefined);
  }
  const saved = finishWorkout(active);
  assert.equal(saved.duration, "18");
  assert.equal(saved.incline, "5");
  assert.equal(validateWorkout(saved), true);
  assert.match(workoutView(active, []), /Save workout/);
});

test("finish saves only checked sets and never mutates the autosaved draft", () => {
  const active = draft();
  const finished = finishWorkout(active, 61000);
  assert.equal(finished.exercises.length, 1);
  assert.equal(finished.exercises[0].sets.length, 1);
  assert.equal(finished.elapsedSeconds, 60);
  assert.equal(active.exercises.length, 2);
  assert.equal(active.exercises[0].sets.length, 2);
});

test("repeat creates independent IDs and keeps prior weights without completing sets", () => {
  const original = finishWorkout(draft(), 61000);
  const repeated = repeatWorkout(original);
  assert.notEqual(repeated.id, original.id);
  assert.notEqual(repeated.exercises[0].id, original.exercises[0].id);
  assert.equal(repeated.exercises[0].sets[0].kg, 60);
  assert.equal(repeated.exercises[0].sets[0].done, false);
  assert.equal(original.exercises[0].sets[0].done, true);
  assert.equal(repeated.date, today());
});

test("merge is repeatable, keeps local versions, and preserves an unfinished workout", () => {
  const local = finishWorkout(draft());
  const active = newWorkout();
  const other = { ...local, id: "other" };
  const current = { workouts: [local], active };
  const incoming = {
    workouts: [{ ...local, title: "Conflicting title" }, other],
    active: newWorkout(),
  };
  const result = mergeBackup(current, incoming);
  assert.equal(result.imported, 1);
  assert.equal(result.state.workouts[0].title, "Gym workout");
  assert.equal(result.state.active, active);
  assert.equal(mergeBackup(result.state, incoming).imported, 0);
  assert.equal(current.workouts.length, 1);
});

test("previous sets remain visible in native inputs and same-day previous sessions are supported", () => {
  const prior = finishWorkout(draft());
  const active = repeatWorkout(prior);
  const html = workoutView(active, [prior], false);
  assert.match(html, /60 × 12/);
  assert.match(html, /LAST TIME/);
  assert.match(html, /value="60"/);
  assert.equal(
    lastExercise(
      [prior],
      active.exercises[0].name,
      new Date(today() + "T23:59:59.999").getTime(),
    ).date,
    today(),
  );
});

test("imported attribute values and exercise names cannot become markup", () => {
  const active = draft();
  active.id = 'x" onclick="bad()';
  active.exercises[0].id = 'e" onclick="bad()';
  active.exercises[0].name = "<img src=x onerror=bad()>";
  assert.ok(!workoutView(active, [], false).includes("<img src=x"));
  assert.ok(
    !workoutView(active, [], false).includes('data-exercise="e" onclick='),
  );
  assert.ok(!historyRows([active]).includes('data-id="x" onclick='));
});

test("invalid dates and malformed nested data are rejected safely", () => {
  assert.equal(validateWorkout({ ...draft(), date: "2026-02-31" }), false);
  assert.equal(validateWorkout({ ...draft(), exercises: [null] }), false);
  assert.equal(
    validateWorkout({
      ...draft(),
      exercises: [{ id: "x", name: "x", sets: [null] }],
    }),
    false,
  );
  assert.throws(() =>
    validateBackup({
      app: "repanda",
      version: 1,
      workouts: [],
      active: { ...draft(), startedAt: undefined },
    }),
  );
});
