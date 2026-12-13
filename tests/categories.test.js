import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialiseCategories,
  categoryFor,
  saveCategory,
  deleteCategory,
  validCategoryData,
} from "../models/categories.js";
import { mergeBackup } from "../features/journal.js";

test("category edits keep IDs stable and move exercises safely on deletion", () => {
  const state = initialiseCategories({
    workouts: [{ exercises: [{ name: "My press", group: "arms" }] }],
    active: { exercises: [{ name: "Chest press", group: "arms" }] },
  });
  saveCategory(state, "Upper body", "arms");
  assert.equal(
    state.categories.find((c) => c.id === "arms").label,
    "Upper body",
  );
  assert.throws(() => saveCategory(state, "upper body"), /already exists/);
  saveCategory(state, "Back", "back");
  deleteCategory(state, "arms", "back");
  assert.equal(categoryFor(state, "Chest press"), "back");
  assert.equal(state.workouts[0].exercises[0].group, "back");
  assert.equal(state.active.exercises[0].group, "back");
  assert.ok(!state.categories.some((c) => c.id === "arms"));
  initialiseCategories(state);
  assert.ok(!state.categories.some((c) => c.id === "arms"));
  assert.equal(validCategoryData(state), true);
});

test("backup merge retains local category labels and imports new groups", () => {
  const state = initialiseCategories({ workouts: [], active: null });
  const incoming = {
    workouts: [],
    active: null,
    categories: [
      { id: "back", label: "Back" },
      { id: "arms", label: "Changed" },
    ],
    exerciseGroups: { "my row": "back" },
  };
  const merged = mergeBackup(state, incoming).state;
  assert.equal(merged.categories.find((c) => c.id === "arms").label, "Arms");
  assert.equal(categoryFor(merged, "My row"), "back");
  assert.equal(validCategoryData({ categories: [] }), false);
  assert.equal(
    validCategoryData({ categories: [{ id: "x", label: "" }] }),
    false,
  );
  assert.throws(() =>
    deleteCategory({ categories: [{ id: "x", label: "Only" }] }, "x", "x"),
  );
});
