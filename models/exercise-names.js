import { EXERCISES } from "./exercise-catalog.js";

export function canonicalExerciseName(name) {
  const key = name
    .trim()
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ");
  if (/^(hip )?abductions?$/.test(key)) return "Hip abduction";
  if (/^(hip )?adductions?$/.test(key)) return "Hip adduction";
  const standard = [...EXERCISES, "Seated leg curl", "Lying leg curl"];
  return (
    standard.find((n) => n.toLowerCase() === key) ||
    name.trim().replace(/\s+/g, " ")
  );
}

// Rename records in place, preserving every workout, set, warm-up and ID.
export function combineExerciseAliases(state) {
  let changed = false;
  const names = new Map();
  for (const workout of [
    ...state.workouts,
    ...(state.editDrafts || []),
    ...(state.pausedWorkouts || []),
    state.active,
  ].filter(Boolean)) {
    for (const exercise of workout.exercises || []) {
      let name = canonicalExerciseName(exercise.name);
      const key = name.toLowerCase();
      name = names.get(key) || name;
      names.set(key, name);
      if (name !== exercise.name) {
        exercise.name = name;
        changed = true;
      }
    }
  }
  if (state.exerciseGroups) {
    for (const key of Object.keys(state.exerciseGroups)) {
      const canonical = canonicalExerciseName(key).trim().toLowerCase();
      if (canonical !== key) {
        if (!Object.hasOwn(state.exerciseGroups, canonical))
          state.exerciseGroups[canonical] = state.exerciseGroups[key];
        delete state.exerciseGroups[key];
        changed = true;
      }
    }
  }
  return changed;
}
