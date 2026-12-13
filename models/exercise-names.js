export function canonicalExerciseName(name) {
  const key = name
    .trim()
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ");
  if (/^(hip )?abductions?$/.test(key)) return "Hip abduction";
  if (/^(hip )?adductions?$/.test(key)) return "Hip adduction";
  return name;
}

// Rename records in place, preserving every workout, set, warm-up and ID.
export function combineExerciseAliases(state) {
  let changed = false;
  for (const workout of [
    ...state.workouts,
    ...(state.editDrafts || []),
    state.active,
  ].filter(Boolean)) {
    for (const exercise of workout.exercises || []) {
      const name = canonicalExerciseName(exercise.name);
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
