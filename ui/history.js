import { htmlTemplate } from "./templates.js";
import { completedSets, pace, durationLabel } from "../models/workout.js";
import { esc, dateLabel, empty } from "./helpers.js";
import { canResumeSavedWorkout } from "../features/journal.js";
export function historyView(workouts, filter = "all") {
  if (!["all", "gym", "cardio"].includes(filter)) filter = "all";
  return htmlTemplate("ui-history-historyView-1", [
    historyRows(
      workouts.filter((workout) => filter === "all" || workout.type === filter),
    ),
    filter === "all" ? "selected" : "",
    filter === "gym" ? "selected" : "",
    filter === "cardio" ? "selected" : "",
  ]);
}
export function historyRows(workouts) {
  return workouts.length
    ? [...workouts]
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            (b.finishedAt || 0) - (a.finishedAt || 0),
        )
        .map((w) =>
          htmlTemplate("ui-history-historyRows-2", [
            esc(w.title),
            dateLabel(w.date),
            w.type === "gym"
              ? `${w.exercises.length} ${w.exercises.length === 1 ? "exercise" : "exercises"} · ${completedSets(w)} completed ${completedSets(w) === 1 ? "set" : "sets"}`
              : `${esc(w.activity)} · ${w.distance} km · ${durationLabel(w.duration)} · ${pace(w.distance, w.duration)} min/km`,
            esc(w.id),
            esc(w.id),
            esc(w.id),
            esc(w.id),
            canResumeSavedWorkout(w)
              ? htmlTemplate("history-resume-button", [esc(w.id)])
              : "",
          ]),
        )
        .join("")
    : empty(
        "You're not working hard enough! Log a workout to see it here.",
        "Log a previous session or get moving...",
      );
}
export function workoutDetail(w) {
  return htmlTemplate("ui-history-workoutDetail-8", [
    esc(w.title),
    dateLabel(w.date),
    w.type === "gym"
      ? w.exercises
          .map((e) =>
            htmlTemplate("ui-history-workoutDetail-4", [
              esc(e.name),
              (e.machineConfig
                ? htmlTemplate("machine-config-detail", [esc(e.machineConfig)])
                : "") +
                (e.warmup?.kg !== undefined &&
                e.warmup.kg !== "" &&
                e.warmup.reps !== ""
                  ? htmlTemplate("exercise-warmup-detail", [
                      esc(e.warmup.kg),
                      esc(e.warmup.reps),
                    ])
                  : "") +
                e.sets
                  .filter((s) => s.done)
                  .map((s, i) =>
                    htmlTemplate("ui-history-workoutDetail-3", [
                      i + 1,
                      s.kg,
                      s.reps,
                    ]),
                  )
                  .join(""),
            ]),
          )
          .join("")
      : htmlTemplate("ui-history-workoutDetail-5", [
          esc(w.activity),
          w.distance,
          durationLabel(w.duration),
          pace(w.distance, w.duration),
          w.activity !== "Rowing" && w.incline !== ""
            ? ` · ${w.incline}% incline`
            : "",
        ]),
    w.type === "gym" && w.warmup
      ? htmlTemplate("ui-history-workoutDetail-6", [esc(w.warmup)])
      : "",
    w.notes ? htmlTemplate("ui-history-workoutDetail-7", [esc(w.notes)]) : "",
  ]);
}
