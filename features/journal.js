import { id, today } from "../models/workout.js";

export function pauseWorkout(state, now = Date.now()) {
  if (!state.active) return;
  const draft = structuredClone(state.active);
  if (draft.editing) {
    state.editDrafts = [
      ...(state.editDrafts || []).filter((w) => w.id !== draft.id),
      draft,
    ];
  } else {
    draft.pausedAt = now;
    state.pausedWorkouts = [
      ...(state.pausedWorkouts || []).filter((w) => w.id !== draft.id),
      draft,
    ];
  }
  state.active = null;
}

export function resumeWorkout(state, workoutId, now = Date.now()) {
  const draft = (state.pausedWorkouts || []).find((w) => w.id === workoutId);
  if (!draft) return false;
  pauseWorkout(state, now);
  state.active = structuredClone(draft);
  state.active.startedAt += Math.max(0, now - (draft.pausedAt || now));
  delete state.active.pausedAt;
  state.pausedWorkouts = state.pausedWorkouts.filter((w) => w.id !== workoutId);
  return true;
}

export function openWorkoutEdit(state, record) {
  if (state.active && !state.active.editing) pauseWorkout(state);
  if (state.active?.id === record.id) return true;
  state.editDrafts ??= [];
  if (state.active) {
    state.editDrafts = state.editDrafts.filter(
      (draft) => draft.id !== state.active.id,
    );
    state.editDrafts.push(structuredClone(state.active));
  }
  const draft = state.editDrafts.find((draft) => draft.id === record.id);
  state.active = { ...structuredClone(draft || record), editing: true };
  state.editDrafts = state.editDrafts.filter((draft) => draft.id !== record.id);
  return true;
}

// Keep only sets explicitly marked complete. Work on a copy so an interrupted
// save can return to the untouched draft.
export function finishWorkout(draft, now = Date.now()) {
  const workout = structuredClone(draft);
  delete workout.editing;
  delete workout.pausedAt;
  if (workout.type === "gym") {
    workout.exercises = workout.exercises
      .map((exercise) => ({
        ...exercise,
        sets: exercise.sets.filter((set) => set.done),
      }))
      .filter((exercise) => exercise.sets.length);
  }
  workout.finishedAt = now;
  workout.elapsedSeconds =
    draft.type === "cardio"
      ? undefined
      : draft.editing
        ? draft.elapsedSeconds
        : draft.manual || draft.date < today()
          ? undefined
          : Math.max(0, Math.floor((now - draft.startedAt) / 1000));
  if (workout.elapsedSeconds === undefined) delete workout.elapsedSeconds;
  return workout;
}

export function repeatWorkout(record) {
  const workout = {
    ...structuredClone(record),
    id: id(),
    date: today(),
    startedAt: Date.now(),
    notes: "",
    warmup: "",
    manual: record.type === "cardio",
    editing: false,
  };
  delete workout.finishedAt;
  delete workout.elapsedSeconds;
  if (workout.type === "gym") {
    workout.exercises = workout.exercises.map((exercise) => ({
      ...exercise,
      id: id(),
      sets: exercise.sets.map((set) => ({ ...set, done: false })),
    }));
  } else {
    workout.distance = "";
    workout.duration = "";
  }
  return workout;
}

export function mergeBackup(current, incoming) {
  const ids = new Set(current.workouts.map((workout) => workout.id));
  const fresh = incoming.workouts.filter((workout) => !ids.has(workout.id));
  return {
    state: {
      ...current,
      restSeconds: current.restSeconds ?? incoming.restSeconds,
      pausedWorkouts: [
        ...(current.pausedWorkouts || []),
        ...(incoming.pausedWorkouts || []).filter(
          (w) =>
            w.id !== current.active?.id &&
            !(current.pausedWorkouts || []).some((local) => local.id === w.id),
        ),
      ],
      customExercises: [
        ...(current.customExercises || []),
        ...(incoming.customExercises || []).filter(
          (e) =>
            !(current.customExercises || []).some(
              (local) => local.name.toLowerCase() === e.name.toLowerCase(),
            ),
        ),
      ],
      deletedExercises: [
        ...new Set([
          ...(current.deletedExercises || []),
          ...(incoming.deletedExercises || []),
        ]),
      ],
      ...(current.editDrafts || incoming.editDrafts
        ? {
            editDrafts: [
              ...(current.editDrafts || []),
              ...(incoming.editDrafts || []).filter(
                (draft) =>
                  draft.id !== current.active?.id &&
                  !(current.editDrafts || []).some(
                    (local) => local.id === draft.id,
                  ),
              ),
            ],
          }
        : {}),
      ...(current.categories || incoming.categories
        ? {
            categories: [
              ...(current.categories || []),
              ...(incoming.categories || []).filter(
                (category) =>
                  !(current.categories || []).some(
                    (local) => local.id === category.id,
                  ),
              ),
            ],
          }
        : {}),
      ...(current.exerciseGroups || incoming.exerciseGroups
        ? {
            exerciseGroups: {
              ...incoming.exerciseGroups,
              ...current.exerciseGroups,
            },
          }
        : {}),
      workouts: [...current.workouts, ...fresh],
      active: current.active || incoming.active || null,
    },
    imported: fresh.length,
  };
}
