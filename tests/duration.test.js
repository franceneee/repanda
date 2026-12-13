import { test } from "node:test";
import assert from "node:assert/strict";
import {
  durationMinutes,
  durationParts,
  durationLabel,
  newWorkout,
} from "../models/workout.js";
import { workoutView } from "../ui/workout.js";
import { historyRows, workoutDetail } from "../ui/history.js";

test("duration uses hours and minutes and preserves the total minutes used for pace", () => {
  assert.equal(durationMinutes("1", "30"), 90);
  assert.equal(durationMinutes("0", "2", "30"), 2.5);
  assert.equal(durationLabel(2.5), "00:02:30");
  assert.equal(durationMinutes("0", "0", "60"), "");
  assert.equal(durationLabel(durationMinutes("12", "59", "59")), "12:59:59");
  assert.equal(durationMinutes("", "45"), 45);
  assert.equal(durationMinutes("", ""), "");
  assert.equal(durationMinutes("0", "60"), "");
  assert.equal(durationMinutes("-1", "30"), "");
  assert.equal(durationMinutes("1.5", "0"), "");
  assert.deepEqual(durationParts(90), { hours: 1, minutes: 30, seconds: 0 });
  assert.equal(durationLabel(90), "01:30:00");
  const workout = { ...newWorkout("cardio"), duration: 90, distance: 5 };
  const html = workoutView(workout, []);
  assert.ok(html.includes('name="duration-hours"'));
  assert.ok(html.includes('name="duration-seconds"'));
  assert.ok(html.includes('name="duration-minutes"'));
  assert.ok(!html.includes('name="duration"'));
  assert.ok(historyRows([workout]).includes("01:30:00"));
  assert.ok(workoutDetail(workout).includes("01:30:00"));
});

test("rowing uses the manual cardio form without treadmill incline", () => {
  const workout = {
    ...newWorkout("cardio"),
    activity: "Rowing",
    distance: "2",
    duration: 10,
  };
  const html = workoutView(workout, []);
  assert.ok(html.includes("Rowing"));
  assert.ok(html.includes('name="duration-seconds"'));
  assert.ok(!html.includes('name="incline"'));
  assert.ok(!html.includes('id="elapsed"'));
  assert.ok(historyRows([workout]).includes("Rowing"));
});
