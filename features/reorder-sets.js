import { isCompleteSet } from "../models/workout.js";

// Index zero is the warm-up slot; all other positions are working sets.
export function reorderSets(exercise, from, to) {
  const rows = [
    { ...(exercise.warmup || { kg: "", reps: "" }) },
    ...exercise.sets,
  ];
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= rows.length ||
    to >= rows.length ||
    from === to
  )
    return false;
  const [moved] = rows.splice(from, 1);
  rows.splice(to, 0, moved);
  exercise.warmup = { kg: rows[0].kg, reps: rows[0].reps };
  exercise.sets = rows
    .slice(1)
    .map((set) => ({ ...set, done: isCompleteSet(set) }));
  return true;
}
