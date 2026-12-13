import { test } from "node:test";
import assert from "node:assert/strict";
import { exerciseGroup } from "../models/workout.js";
import { EXERCISE_CATEGORIES, EXERCISES } from "../models/exercise-catalog.js";

test("catalog drives categories and supports custom muscle groups", () => {
  assert.ok(EXERCISE_CATEGORIES.some((category) => category.id === "abs"));
  assert.equal(exerciseGroup("Abdominal crunch"), "abs");
  assert.equal(exerciseGroup("My custom movement", "abs"), "abs");
  assert.equal(
    exerciseGroup("My custom movement", "future-group"),
    "future-group",
  );
  assert.equal(exerciseGroup("Leg curl", "arms"), "legs");
  assert.ok(EXERCISES.includes("Hip adduction"));
});

test("abductions and adductions appear under legs even with an older arms classification", () => {
  for (const name of [
    "Abductions",
    "Adductions",
    "Abductor machine",
    "Adductor machine",
    "Hip abduction",
    "Seated adduction",
  ]) {
    assert.equal(exerciseGroup(name), "legs");
    assert.equal(exerciseGroup(name, "arms"), "legs");
  }
  assert.equal(exerciseGroup("Shoulder abduction"), "arms");
  assert.equal(exerciseGroup("Custom exercise", "legs"), "legs");
});
