import { EXERCISE_CATEGORIES, exerciseGroup } from "./exercise-catalog.js";
import {
  canonicalExerciseName,
  combineExerciseAliases,
} from "./exercise-names.js";

const keyFor = (name) => canonicalExerciseName(name).toLowerCase();
const allDrafts = (state) =>
  [
    ...state.workouts,
    ...(state.editDrafts || []),
    ...(state.pausedWorkouts || []),
    state.active,
  ].filter(Boolean);

export function exerciseLibrary(state) {
  const entries = new Map();
  const hidden = new Set(state.deletedExercises || []);
  const add = (name, group) => {
    const key = keyFor(name);
    if (!hidden.has(key))
      entries.set(key, {
        name: entries.get(key)?.name || canonicalExerciseName(name),
        group: categoryFor(state, name, group),
      });
  };
  EXERCISE_CATEGORIES.forEach((c) =>
    c.exercises.forEach((name) => add(name, c.id)),
  );
  allDrafts(state).forEach((w) =>
    (w.exercises || []).forEach((e) => add(e.name, e.group)),
  );
  (state.customExercises || []).forEach((e) => add(e.name, e.group));
  return [...entries.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function saveExercise(state, name, group, oldName) {
  name = name.trim().replace(/\s+/g, " ");
  if (!name || name.length > 100)
    throw new Error("Use an exercise name between 1 and 100 characters.");
  if (!state.categories.some((c) => c.id === group))
    throw new Error("Choose a category.");
  const key = keyFor(name),
    oldKey = oldName ? keyFor(oldName) : key;
  if (
    exerciseLibrary(state).some(
      (e) => keyFor(e.name) === key && (!oldName || key !== oldKey),
    )
  )
    throw new Error("That exercise already exists.");
  name = canonicalExerciseName(name);
  state.deletedExercises = (state.deletedExercises || []).filter(
    (k) => k !== key,
  );
  if (oldName && oldKey !== key) state.deletedExercises.push(oldKey);
  state.customExercises = (state.customExercises || []).filter(
    (e) => ![key, oldKey].includes(keyFor(e.name)),
  );
  state.customExercises.push({ name, group });
  delete state.exerciseGroups[oldKey];
  state.exerciseGroups[key] = group;
  for (const w of allDrafts(state))
    for (const e of w.exercises || []) {
      if (keyFor(e.name) === oldKey) {
        e.name = name;
        e.group = group;
      }
    }
}

export function deleteExercise(state, name) {
  const key = keyFor(name);
  state.deletedExercises = [
    ...new Set([...(state.deletedExercises || []), key]),
  ];
  state.customExercises = (state.customExercises || []).filter(
    (e) => keyFor(e.name) !== key,
  );
  // Historical sets remain intact; deletion removes the exercise from the picker.
}

export function initialiseCategories(state) {
  combineExerciseAliases(state);
  state.categories ??= EXERCISE_CATEGORIES.map(({ id, label }) => ({
    id,
    label,
  }));
  state.exerciseGroups ??= {};
  for (const workout of allDrafts(state)) {
    for (const exercise of workout.exercises || []) {
      if (
        exercise.group &&
        !state.categories.some((c) => c.id === exercise.group)
      ) {
        state.categories.push({ id: exercise.group, label: exercise.group });
      }
    }
  }
  return state;
}

export function categoryFor(state, name, savedGroup) {
  const key = name.trim().toLowerCase();
  const group = Object.hasOwn(state.exerciseGroups, key)
    ? state.exerciseGroups[key]
    : exerciseGroup(name, savedGroup);
  return state.categories.some((c) => c.id === group)
    ? group
    : state.categories[0].id;
}

export function saveCategory(state, label, categoryId = crypto.randomUUID()) {
  label = label.trim();
  if (!label || label.length > 60)
    throw new Error("Use a category name between 1 and 60 characters.");
  if (
    state.categories.some(
      (c) =>
        c.id !== categoryId && c.label.toLowerCase() === label.toLowerCase(),
    )
  )
    throw new Error("That category name already exists.");
  const category = state.categories.find((c) => c.id === categoryId);
  if (category) category.label = label;
  else state.categories.push({ id: categoryId, label });
}

export function deleteCategory(state, categoryId, replacementId) {
  if (
    state.categories.length < 2 ||
    categoryId === replacementId ||
    !state.categories.some((c) => c.id === replacementId)
  )
    throw new Error("Choose another category to move the exercises into.");
  const names = new Set(EXERCISE_CATEGORIES.flatMap((c) => c.exercises));
  for (const workout of allDrafts(state)) {
    for (const exercise of workout.exercises || []) {
      names.add(exercise.name);
      if (categoryFor(state, exercise.name, exercise.group) === categoryId)
        exercise.group = replacementId;
    }
  }
  for (const name of names) {
    if (categoryFor(state, name) === categoryId)
      state.exerciseGroups[name.trim().toLowerCase()] = replacementId;
  }
  for (const key of Object.keys(state.exerciseGroups)) {
    if (state.exerciseGroups[key] === categoryId)
      state.exerciseGroups[key] = replacementId;
  }
  for (const exercise of state.customExercises || []) {
    if (exercise.group === categoryId) exercise.group = replacementId;
  }
  state.categories = state.categories.filter((c) => c.id !== categoryId);
}

export function validCategoryData(data) {
  return (
    (data.customExercises === undefined ||
      (Array.isArray(data.customExercises) &&
        data.customExercises.every(
          (e) =>
            e &&
            typeof e.name === "string" &&
            e.name.trim() &&
            e.name.length <= 100 &&
            typeof e.group === "string" &&
            e.group,
        ))) &&
    (data.deletedExercises === undefined ||
      (Array.isArray(data.deletedExercises) &&
        data.deletedExercises.every(
          (name) => typeof name === "string" && name,
        ))) &&
    (data.categories === undefined ||
      (Array.isArray(data.categories) &&
        data.categories.length > 0 &&
        data.categories.every(
          (c) =>
            c &&
            typeof c.id === "string" &&
            c.id &&
            typeof c.label === "string" &&
            c.label.trim() &&
            c.label.length <= 60,
        ) &&
        new Set(data.categories.map((c) => c.id)).size ===
          data.categories.length)) &&
    (data.exerciseGroups === undefined ||
      (data.exerciseGroups !== null &&
        typeof data.exerciseGroups === "object" &&
        !Array.isArray(data.exerciseGroups) &&
        Object.values(data.exerciseGroups).every(
          (g) => typeof g === "string" && g,
        )))
  );
}
