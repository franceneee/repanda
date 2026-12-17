import { validCategoryData } from "./categories.js";
export { EXERCISES, exerciseGroup } from "./exercise-catalog.js";
export const id = () => crypto.randomUUID();

export const isCompleteSet = (set) =>
  String(set.kg ?? "").trim() !== "" &&
  Number.isFinite(Number(set.kg)) &&
  Number(set.kg) >= 0 &&
  Number.isInteger(Number(set.reps)) &&
  Number(set.reps) > 0;

export function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function newWorkout(type = "gym") {
  return {
    id: id(),
    type,
    date: today(),
    startedAt: Date.now(),
    manual: type === "cardio",
    title: type === "gym" ? "Gym workout" : "Cardio workout",
    notes: "",
    warmup: "",
    exercises: [],
    distance: "",
    duration: "",
    incline: "",
    activity: "Run",
  };
}

export function lastExercise(history, name, before = Infinity) {
  return history
    .filter(
      (workout) =>
        workout.type === "gym" &&
        new Date(workout.date + "T00:00:00").getTime() < before,
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.finishedAt || 0) - (a.finishedAt || 0),
    )
    .flatMap((workout) =>
      workout.exercises
        .filter(
          (exercise) =>
            exercise.name.trim().toLowerCase() === name.trim().toLowerCase(),
        )
        .map((exercise) => ({ ...exercise, date: workout.date })),
    )
    .find((exercise) => exercise.sets.some((set) => set.done));
}

export function pace(distance, minutes) {
  if (!(Number(distance) > 0 && Number(minutes) > 0)) return "—";
  const seconds = Math.round((Number(minutes) * 60) / Number(distance));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function durationParts(minutes) {
  if (minutes === "" || minutes === undefined)
    return { hours: "", minutes: "", seconds: "" };
  const total = Math.max(0, Math.round((Number(minutes) || 0) * 60));
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}
export function durationLabel(minutes) {
  const parts = durationParts(minutes);
  return [parts.hours, parts.minutes, parts.seconds]
    .map((value) => String(value || 0).padStart(2, "0"))
    .join(":");
}
export function durationMinutes(hours, minutes, seconds = "") {
  if (hours === "" && minutes === "" && seconds === "") return "";
  const h = Number(hours),
    m = Number(minutes),
    s = Number(seconds);
  if (
    !Number.isInteger(h) ||
    h < 0 ||
    !Number.isInteger(m) ||
    m < 0 ||
    m > 59 ||
    !Number.isInteger(s) ||
    s < 0 ||
    s > 59
  )
    return "";
  return (h * 3600 + m * 60 + s) / 60;
}

const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => typeof value === "string";
const numeric = (value) =>
  (typeof value === "number" || (text(value) && value.trim() !== "")) &&
  Number.isFinite(Number(value));
const nonnegative = (value) => numeric(value) && Number(value) >= 0;
function validDate(value) {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function validateWorkout(workout, options = {}) {
  if (
    !object(workout) ||
    !text(workout.id) ||
    !workout.id ||
    !["gym", "cardio"].includes(workout.type) ||
    !validDate(workout.date) ||
    !text(workout.title) ||
    !text(workout.notes)
  )
    return false;
  for (const key of ["startedAt", "finishedAt", "elapsedSeconds", "pausedAt"]) {
    if (workout[key] !== undefined && !nonnegative(workout[key])) return false;
  }
  if (workout.editing !== undefined && typeof workout.editing !== "boolean")
    return false;
  if (workout.manual !== undefined && typeof workout.manual !== "boolean")
    return false;
  if (workout.resumed !== undefined && typeof workout.resumed !== "boolean")
    return false;
  if (workout.warmup !== undefined && !text(workout.warmup)) return false;
  if (workout.type === "gym") {
    if (!Array.isArray(workout.exercises)) return false;
    const ids = new Set();
    return workout.exercises.every((exercise) => {
      if (
        !object(exercise) ||
        !text(exercise.id) ||
        !exercise.id ||
        ids.has(exercise.id) ||
        !text(exercise.name) ||
        !exercise.name.trim() ||
        !Array.isArray(exercise.sets)
      )
        return false;
      ids.add(exercise.id);
      if (
        exercise.machineConfig !== undefined &&
        (!text(exercise.machineConfig) || exercise.machineConfig.length > 500)
      )
        return false;
      if (
        exercise.group !== undefined &&
        (typeof exercise.group !== "string" || !exercise.group.trim())
      )
        return false;
      if (exercise.warmup !== undefined) {
        const warmup = exercise.warmup;
        if (
          !object(warmup) ||
          !(
            (options?.draft === true &&
              (warmup.kg === "" || nonnegative(warmup.kg)) &&
              (warmup.reps === "" ||
                (numeric(warmup.reps) &&
                  Number.isInteger(Number(warmup.reps)) &&
                  Number(warmup.reps) > 0))) ||
            (warmup.kg === "" && warmup.reps === "") ||
            (nonnegative(warmup.kg) &&
              numeric(warmup.reps) &&
              Number.isInteger(Number(warmup.reps)) &&
              Number(warmup.reps) > 0)
          )
        )
          return false;
      }
      return exercise.sets.every(
        (set) =>
          object(set) &&
          typeof set.done === "boolean" &&
          [set.kg, set.reps].every(
            (value) => value === "" || nonnegative(value),
          ) &&
          (set.reps === "" || Number.isInteger(Number(set.reps))) &&
          (!set.done || (set.kg !== "" && Number(set.reps) > 0)),
      );
    });
  }
  return (
    ["distance", "duration", "incline"].every(
      (key) => workout[key] === "" || nonnegative(workout[key]),
    ) && text(workout.activity)
  );
}

export function validateBackup(data) {
  if (
    !object(data) ||
    data.app !== "repanda" ||
    data.version !== 1 ||
    !validCategoryData(data) ||
    (data.restSeconds !== undefined && !validRestSeconds(data.restSeconds)) ||
    (data.pausedWorkouts !== undefined &&
      (!Array.isArray(data.pausedWorkouts) ||
        !data.pausedWorkouts.every(
          (w) =>
            validateWorkout(w, { draft: true }) &&
            nonnegative(w.startedAt) &&
            nonnegative(w.pausedAt),
        ))) ||
    (data.editDrafts !== undefined &&
      (!Array.isArray(data.editDrafts) ||
        !data.editDrafts.every(
          (draft) =>
            validateWorkout(draft, { draft: true }) && draft.editing === true,
        ))) ||
    !Array.isArray(data.workouts) ||
    !data.workouts.every(validateWorkout) ||
    (data.active !== null &&
      (!validateWorkout(data.active, { draft: true }) ||
        !nonnegative(data.active.startedAt)))
  ) {
    throw new Error(
      "This is not a valid Repanda backup. Your current data has not changed.",
    );
  }
  if (
    new Set(data.workouts.map((workout) => workout.id)).size !==
    data.workouts.length
  )
    throw new Error("Backup contains duplicate workouts.");
  return data;
}

export const completedSets = (workout) =>
  workout.exercises?.reduce(
    (count, exercise) => count + exercise.sets.filter((set) => set.done).length,
    0,
  ) || 0;

export const DEFAULT_REST_SECONDS = 90;
export const MAX_REST_SECONDS = 3600;

export function validRestSeconds(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_REST_SECONDS;
}
