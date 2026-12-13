import { htmlTemplate } from "./templates.js";
import { today } from "../models/workout.js";
import { esc, empty } from "./helpers.js";
export function progressView(workouts) {
  const now = new Date(today() + "T12:00:00");
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const key = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const week = workouts.filter(
    (w) => w.date >= key(monday) && w.date <= today(),
  );
  const gym = week.filter((w) => w.type === "gym");
  const cardio = week.filter((w) => w.type === "cardio");
  const exercises = [
    ...new Set(
      workouts
        .filter((w) => w.type === "gym")
        .flatMap((w) => w.exercises.map((e) => e.name)),
    ),
  ];
  return htmlTemplate("ui-progress-progressView-3", [
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      .map((label, i) => {
        const d = new Date(monday);
        d.setDate(d.getDate() + i);
        const count = workouts.filter((w) => w.date === key(d)).length;
        return htmlTemplate("ui-progress-progressView-1", [
          count ? "logged" : "",
          count,
          count || "·",
          label,
        ]);
      })
      .join(""),
    gym.length,
    cardio.reduce((n, w) => n + Number(w.distance), 0).toFixed(1),
    workouts.length,
    exercises.length
      ? exercises
          .map((name) => {
            const sessions = [...workouts]
              .sort(
                (a, b) =>
                  b.date.localeCompare(a.date) ||
                  (b.finishedAt || 0) - (a.finishedAt || 0),
              )
              .flatMap((w) =>
                (w.exercises || [])
                  .filter((e) => e.name === name)
                  .map((e) => ({
                    date: w.date,
                    sets: e.sets.filter((s) => s.done),
                  })),
              )
              .filter((e) => e.sets.length);
            if (!sessions.length) return "";
            const max = Math.max(
              ...sessions.flatMap((e) => e.sets.map((s) => Number(s.kg))),
            );
            const last = sessions[0];
            return htmlTemplate("ui-progress-progressView-2", [
              esc(name),
              last.sets.map((s) => `${s.kg} × ${s.reps}`).join(", "),
              max,
            ]);
          })
          .join("")
      : empty(
          "Room to grow",
          "Your exercise history will appear after your first gym session.",
        ),
  ]);
}
