// One-time correction authorised for the existing journal. Future entries use
// total resistance entered by the user; this is not an automatic plate adder.
export function correctHighRowBaseWeight(state) {
  if (state.highRowBaseCorrected) return false;
  for (const workout of [
    ...state.workouts,
    ...(state.editDrafts || []),
    state.active,
  ].filter(Boolean)) {
    let corrected = false;
    for (const exercise of workout.exercises || []) {
      const name = exercise.name.toLowerCase().replace(/[-\s]/g, "");
      if (!/^isolateralhighrows?$/.test(name)) continue;
      for (const set of [exercise.warmup, ...exercise.sets].filter(Boolean)) {
        if (
          set.kg === "" ||
          !Number.isFinite(Number(set.kg)) ||
          Number(set.kg) < 0 ||
          Number(set.kg) === 0.9
        )
          continue;
        set.kg = Math.round((Number(set.kg) + 0.9) * 100) / 100;
        corrected = true;
      }
    }
    if (corrected)
      workout.notes =
        `${workout.notes || ""}\nIso-lateral high row weights corrected to include 0.9 kg base resistance per arm; earlier notes may list plate weights.`.trim();
  }
  state.highRowBaseCorrected = true;
  return true;
}
