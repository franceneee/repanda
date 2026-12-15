import { htmlTemplate } from "./templates.js";
import {
  lastExercise,
  pace,
  today,
  durationParts,
  DEFAULT_REST_SECONDS,
  MAX_REST_SECONDS,
} from "../models/workout.js";
import { esc, dateLabel, field } from "./helpers.js";
import { categoryFor } from "../models/categories.js";
import { exerciseGroup } from "../models/exercise-catalog.js";
export function workoutView(
  w,
  history,
  editing,
  paused = [],
  state,
  collapsed = new Set(),
) {
  const resume = paused?.length
    ? htmlTemplate("paused-workouts", [
        paused
          .map((draft) =>
            htmlTemplate("paused-workout-row", [
              esc(draft.title),
              dateLabel(draft.date),
              esc(draft.id),
            ]),
          )
          .join(""),
      ])
    : "";
  if (!w) return resume + htmlTemplate("workout-start-screen");
  const past = w.manual || w.date < today();
  const cardio = w.type === "cardio";
  const gym = w.type === "gym";
  const timed = !past && !cardio;
  const showRestControls = !editing && timed;
  const saveLabel = editing
    ? "Save changes"
    : timed
      ? "Finish workout"
      : "Save workout";
  return (
    resume +
    htmlTemplate("workout-screen", [
      editing ? "Edit workout" : cardio ? "Log cardio" : "Your workout",
      dateLabel(w.date),
      gym ? "Strength training" : esc(w.activity),
      timed ? htmlTemplate("workout-elapsed-timer") : "",
      editing
        ? "Editing"
        : cardio
          ? "Manual log"
          : past
            ? "Manual log"
            : "In progress",
      showRestControls ? htmlTemplate("workout-rest-area") : "",
      cardio ? "open" : "",
      field("Workout name", "title", w.title),
      field("Date", "date", w.date, "date", `max="${today()}"`),
      esc(w.notes),
      gym
        ? w.exercises.length
          ? w.exercises
              .map((e) => exerciseView(e, w, history, state, collapsed))
              .join("")
          : htmlTemplate("workout-empty-exercises")
        : cardioView(w),
      gym ? htmlTemplate("add-exercise-button") : "",
      !editing ? htmlTemplate("pause-workout-button") : "",
      htmlTemplate("workout-edit-actions", [
        saveLabel,
        editing ? "Discard changes" : "Discard workout",
      ]),
      showRestControls
        ? field(
            "Rest between sets (seconds)",
            "rest-seconds",
            state?.restSeconds ?? DEFAULT_REST_SECONDS,
            "number",
            `min="1" max="${MAX_REST_SECONDS}" step="1" inputmode="numeric" required`,
          )
        : "",
    ])
  );
}
function exerciseView(e, w, history, state, collapsed) {
  const previous = lastExercise(
    history.filter((x) => x.id !== w.id),
    e.name,
    new Date(w.date + "T23:59:59.999").getTime(),
  );
  const sets = previous?.sets.filter((s) => s.done) || [];
  return htmlTemplate("workout-exercise-card", [
    esc(e.id),
    esc(e.name),
    esc(e.id),
    esc(e.name),
    previous
      ? "Last session · " + dateLabel(previous.date)
      : "First session · your starting point",
    htmlTemplate("exercise-warmup-row", [
      esc(e.warmup?.kg ?? ""),
      esc(e.warmup?.reps ?? ""),
      esc(e.name),
      previous?.warmup?.kg !== undefined && previous.warmup.kg !== ""
        ? `${esc(previous.warmup.kg)} x ${esc(previous.warmup.reps)}`
        : "-",
    ]) +
      e.sets
        .map((s, i) =>
          htmlTemplate("workout-set-row", [
            s.done ? "checked" : "",
            i + 1,
            sets[i] ? `${sets[i].kg} × ${sets[i].reps}` : "—",
            i,
            esc(s.kg),
            esc(sets[i]?.kg ?? "—"),
            esc(e.name),
            i + 1,
            i,
            esc(s.reps),
            esc(sets[i]?.reps ?? "—"),
            esc(e.name),
            i + 1,
            !w.editing && !w.manual && w.date === today()
              ? htmlTemplate("set-rest-button", [esc(e.name), i + 1])
              : "",
          ]),
        )
        .join(""),
    esc(e.id),
    esc(e.id),
    (state
      ? categoryFor(state, e.name, e.group)
      : exerciseGroup(e.name, e.group)) === "legs"
      ? htmlTemplate("machine-config-field", [
          esc(e.machineConfig || ""),
          previous?.machineConfig
            ? `Last time: ${esc(previous.machineConfig)}`
            : "e.g. Seat 3, backrest 2, starting angle 4",
        ])
      : "",
    collapsed.has(e.id) ? "false" : "true",
    collapsed.has(e.id) ? "hidden" : "",
    `${e.sets.length} ${e.sets.length === 1 ? "set" : "sets"}`,
  ]);
}
function cardioView(w) {
  const duration = durationParts(w.duration);
  return htmlTemplate("workout-cardio-fields", [
    ["Run", "Walk", "Treadmill run", "Treadmill walk", "Rowing"]
      .map((a) =>
        htmlTemplate("workout-treadmill-fields", [
          w.activity === a ? "selected" : "",
          a,
        ]),
      )
      .join(""),
    field(
      "Distance (km)",
      "distance",
      w.distance,
      "number",
      'min="0.01" step="0.01" inputmode="decimal"',
    ),
    htmlTemplate("duration-fields", [
      duration.hours,
      duration.minutes,
      duration.seconds,
    ]),
    w.activity === "Rowing"
      ? ""
      : field(
          "Incline (%) · optional",
          "incline",
          w.incline,
          "number",
          'min="0" max="100" step="0.5" inputmode="decimal"',
        ),
    pace(w.distance, w.duration),
  ]);
}
