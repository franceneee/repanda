import { test } from "node:test";
import assert from "node:assert/strict";
import { historyView } from "../ui/history.js";
import { newWorkout } from "../models/workout.js";

test("history renders the remembered filter and only matching sessions", () => {
  const workouts = [
    { ...newWorkout("gym"), title: "Strength session" },
    { ...newWorkout("cardio"), title: "Morning run" },
  ];
  for (let visit = 0; visit < 2; visit++) {
    const html = historyView(workouts, "cardio");
    assert.match(html, /value="cardio" selected/);
    assert.ok(html.includes("Morning run"));
    assert.ok(!html.includes("Strength session"));
  }
  assert.ok(historyView(workouts, "gym").includes("Strength session"));
  assert.ok(!historyView(workouts, "gym").includes("Morning run"));
  assert.ok(historyView(workouts).includes("Strength session"));
});
