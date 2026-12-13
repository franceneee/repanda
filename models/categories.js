import { EXERCISE_CATEGORIES, exerciseGroup } from "./exercise-catalog.js";

export function initialiseCategories(state) {
  state.categories ??= EXERCISE_CATEGORIES.map(({ id, label }) => ({
    id,
    label,
  }));
  state.exerciseGroups ??= {};
  for (const workout of [...state.workouts, state.active].filter(Boolean)) {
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
  for (const workout of [...state.workouts, state.active].filter(Boolean)) {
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
  state.categories = state.categories.filter((c) => c.id !== categoryId);
}

export function validCategoryData(data) {
  return (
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
