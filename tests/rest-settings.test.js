import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newWorkout,
  today,
  validRestSeconds,
  validateBackup,
} from "../models/workout.js";
import { mergeBackup } from "../features/journal.js";
import { workoutView } from "../ui/workout.js";
const saved = () => ({ ...newWorkout(), exercises: [] });
test("rest duration validates boundaries, restores from backup, and appears in workout details", () => {
  for (const value of [1, 45, 120, 3600])
    assert.equal(validRestSeconds(value), true);
  for (const value of [0, -1, 3601, 2.5, NaN, "90"])
    assert.equal(validRestSeconds(value), false);
  const backup = {
    app: "repanda",
    version: 1,
    workouts: [],
    active: null,
    restSeconds: 120,
  };
  assert.ok(validateBackup(backup));
  assert.throws(() => validateBackup({ ...backup, restSeconds: -1 }));
  assert.equal(
    mergeBackup({ workouts: [], active: null }, backup).state.restSeconds,
    120,
  );
  assert.equal(
    mergeBackup({ ...backup, restSeconds: 45 }, backup).state.restSeconds,
    45,
  );
  const html = workoutView({ ...saved(), date: today() }, [], false, [], {
    restSeconds: 120,
    exerciseGroups: {},
    categories: [{ id: "legs", label: "Legs" }],
  });
  assert.equal((html.match(/name="rest-seconds"/g) || []).length, 1);
  assert.ok(html.indexOf('name="rest-seconds"') > html.indexOf("<details"));
  assert.ok(html.indexOf('name="rest-seconds"') < html.indexOf("</details>"));
  assert.match(html, /value="120"/);
});
