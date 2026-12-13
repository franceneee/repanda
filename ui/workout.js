import { htmlTemplate } from "./templates.js";
import { lastExercise, pace, today, durationParts } from "../models/workout.js";
import { esc, dateLabel, field } from "./helpers.js";
export function workoutView(w, history, editing) {
  if (!w) return htmlTemplate("ui-workout-workoutView-1");
  const past = w.manual || w.date < today();
  const cardio = w.type === "cardio";
  const timed = !past && !cardio;
  return htmlTemplate("ui-workout-workoutView-7", [
    editing ? "Edit workout" : cardio ? "Log cardio" : "Your workout",
    dateLabel(w.date),
    w.type === "gym" ? "Strength training" : esc(w.activity),
    timed ? htmlTemplate("ui-workout-workoutView-2") : "",
    editing
      ? "Editing"
      : cardio
        ? "Manual log"
        : past
          ? "Manual log"
          : "In progress",
    !editing && timed ? htmlTemplate("ui-workout-workoutView-3") : "",
    cardio ? "open" : "",
    field("Workout name", "title", w.title),
    field("Date", "date", w.date, "date", `max="${today()}"`),
    esc(w.notes),
    w.type === "gym"
      ? w.exercises.map((e) => exerciseView(e, w, history)).join("") +
        htmlTemplate("ui-workout-workoutView-6", [
          !w.exercises.length ? htmlTemplate("ui-workout-workoutView-5") : "",
        ])
      : cardioView(w),
    editing
      ? "Save changes"
      : cardio
        ? "Save workout"
        : past
          ? "Save workout"
          : "Finish workout",
    editing ? "Discard changes" : "Discard workout",
  ]);
}
function exerciseView(e, w, history) {
  const previous = lastExercise(
    history.filter((x) => x.id !== w.id),
    e.name,
    new Date(w.date + "T23:59:59.999").getTime(),
  );
  const sets = previous?.sets.filter((s) => s.done) || [];
  return htmlTemplate("ui-workout-exerciseView-9", [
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
    ]) +
      e.sets
        .map((s, i) =>
          htmlTemplate("ui-workout-exerciseView-8", [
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
  ]);
}
function cardioView(w) {
  const duration = durationParts(w.duration);
  return htmlTemplate("ui-workout-cardioView-11", [
    ["Run", "Walk", "Treadmill run", "Treadmill walk", "Rowing"]
      .map((a) =>
        htmlTemplate("ui-workout-cardioView-10", [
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
