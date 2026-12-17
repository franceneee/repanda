import { reorderSets } from "./features/reorder-sets.js";
import { installSetReordering } from "./ui/reorder.js";
import {
  canonicalExerciseName,
  combineExerciseAliases,
} from "./models/exercise-names.js";
import {
  initialiseCategories,
  categoryFor,
  saveCategory,
  deleteCategory,
  exerciseLibrary,
  saveExercise,
  deleteExercise,
} from "./models/categories.js";
import { htmlTemplate } from "./ui/templates.js";
import {
  finishWorkout,
  openWorkoutEdit,
  repeatWorkout,
  mergeBackup,
  pauseWorkout,
  resumeWorkout,
  resumeSavedWorkout,
} from "./features/journal.js";
import { readState, writeState } from "./db/db.js";
import {
  exerciseGroup,
  id,
  newWorkout,
  lastExercise,
  completedSets,
  DEFAULT_REST_SECONDS,
  validRestSeconds,
  isCompleteSet,
  durationMinutes,
  validateBackup,
  validateWorkout,
  pace,
  today,
} from "./models/workout.js";
import { esc, field } from "./ui/helpers.js";
import { workoutView } from "./ui/workout.js";
import { historyView, historyRows, workoutDetail } from "./ui/history.js";
import { progressView } from "./ui/progress.js";
import { backupView } from "./ui/backup.js";
const app = document.querySelector("#app"),
  dialog = document.querySelector("#dialog");
let state = { workouts: [], active: null },
  saveQueue = Promise.resolve(),
  restUntil = 0,
  historyFilter = "all",
  libraryCategory = "legs",
  toastTimeout;
const route = () => location.hash.slice(1) || "workout";
const collapsedExercises = new Set();
installSetReordering(app, (exerciseId, from, to) => {
  const exercise = state.active?.exercises?.find((e) => e.id === exerciseId);
  if (!exercise || !reorderSets(exercise, from, to)) return;
  save();
  render();
  const section = [...app.querySelectorAll("[data-exercise]")].find(
    (el) => el.dataset.exercise === exerciseId,
  );
  section
    ?.querySelector(`[data-row-index="${to}"] [data-drag-set]`)
    ?.focus({ preventScroll: true });
  toast(to === 0 ? "Moved to warm-up." : `Moved to set ${to}.`);
});
// Keep text visible until the image really loads, including cached images.
document.addEventListener(
  "load",
  (event) => {
    if (event.target.matches?.(".action-icon"))
      event.target.closest("button").classList.add("icon-loaded");
  },
  true,
);
document.addEventListener(
  "error",
  (event) => {
    if (event.target.matches?.(".action-icon"))
      event.target.closest("button").classList.remove("icon-loaded");
  },
  true,
);
function toast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.remove("visible"), 4000);
}
function save() {
  const snapshot = structuredClone(state);
  saveQueue = saveQueue
    .catch(() => {})
    .then(() => writeState(snapshot))
    .catch((error) => {
      toast("Storage failed. Keep this tab open and export a backup.");
      throw error;
    });
  saveQueue.catch(() => {});
  return saveQueue;
}
function render() {
  const tab = ["workout", "history", "progress", "backup"].includes(route())
    ? route()
    : "workout";
  app.innerHTML =
    tab === "workout"
      ? workoutView(
          state.active,
          state.workouts,
          state.active?.editing,
          state.pausedWorkouts,
          state,
          collapsedExercises,
        )
      : tab === "history"
        ? historyView(state.workouts, historyFilter)
        : tab === "progress"
          ? progressView(state.workouts)
          : backupView();
  document.querySelectorAll("nav a").forEach((a) => {
    a.classList.toggle("active", a.dataset.tab === tab);
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  tick();
}
function show(html) {
  const previousTitle = dialog.querySelector("h2")?.textContent;
  dialog.innerHTML = html;
  if (previousTitle !== dialog.querySelector("h2")?.textContent)
    dialog.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}
function close() {
  dialog.close();
}
function confirmAction(title, body, label, action) {
  show(
    htmlTemplate("app-confirmAction-1", [
      title,
      body,
      label,
      title.startsWith("Import")
        ? "m5 12 4 4L19 6"
        : "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
      title.startsWith("Import") ? "" : "danger",
    ]),
  );
  dialog.querySelector("#confirm-action").onclick = () => {
    close();
    action();
  };
}
function goWorkout() {
  if (route() !== "workout") location.hash = "workout";
  else render();
  window.scrollTo(0, 0);
}
function start(type, date) {
  pauseWorkout(state);
  state.active = newWorkout(type);
  if (date) state.active.date = date;
  if (date) state.active.manual = true;
  save();
  goWorkout();
}
function manageCategories() {
  show(
    htmlTemplate("category-manager", [
      state.categories
        .map((category) =>
          htmlTemplate("category-manager-row", [
            esc(category.id),
            esc(category.label),
            state.categories
              .filter((other) => other.id !== category.id)
              .map((other) =>
                htmlTemplate("exercise-category-option", [
                  esc(other.id),
                  esc(other.label),
                ]),
              )
              .join(""),
            state.categories.length === 1 ? "disabled" : "",
          ]),
        )
        .join(""),
    ]),
  );
  dialog.querySelector("#manage-exercises").onclick = manageExercises;
  dialog.querySelector("#new-category-form").onsubmit = async (event) => {
    event.preventDefault();
    await changeCategories(() =>
      saveCategory(state, dialog.querySelector("#new-category-name").value),
    );
  };
  dialog.querySelectorAll("[data-category-row]").forEach((row) => {
    row.querySelector("[data-rename-category]").onclick = () =>
      changeCategories(() =>
        saveCategory(
          state,
          row.querySelector("input").value,
          row.dataset.categoryRow,
        ),
      );
    row.querySelector("[data-delete-category]").onclick = () =>
      changeCategories(() =>
        deleteCategory(
          state,
          row.dataset.categoryRow,
          row.querySelector("select").value,
        ),
      );
  });
}

function manageExercises() {
  if (!state.categories.some((c) => c.id === libraryCategory))
    libraryCategory = state.categories[0].id;
  const options = (selected) =>
    state.categories
      .map((c) =>
        htmlTemplate("library-category-option", [
          esc(c.id),
          esc(c.label),
          c.id === selected ? "selected" : "",
        ]),
      )
      .join("");
  show(
    htmlTemplate("exercise-manager", [
      exerciseLibrary(state)
        .map((e) =>
          htmlTemplate("exercise-manager-row", [
            esc(e.name),
            options(e.group),
            esc(e.group),
          ]),
        )
        .join(""),
      options(libraryCategory),
      state.categories
        .map((c) =>
          htmlTemplate("library-category-tab", [esc(c.id), esc(c.label)]),
        )
        .join(""),
    ]),
  );
  const selectCategory = (category) => {
    libraryCategory = category;
    dialog.querySelectorAll("[data-library-category]").forEach((tab) => {
      const selected = tab.dataset.libraryCategory === category;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    let count = 0;
    dialog.querySelectorAll("[data-library-exercise]").forEach((row) => {
      row.hidden = row.dataset.libraryGroup !== category;
      if (!row.hidden) count++;
    });
    dialog.querySelector("#library-empty").hidden = count > 0;
    dialog
      .querySelector("#library-panel")
      .setAttribute("aria-labelledby", `library-tab-${category}`);
    dialog.querySelector("#library-new-category").value = category;
  };
  dialog.querySelectorAll("[data-library-category]").forEach((tab) => {
    tab.onclick = () => selectCategory(tab.dataset.libraryCategory);
    tab.onkeydown = (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        return;
      event.preventDefault();
      const categories = state.categories;
      const index = categories.findIndex((c) => c.id === libraryCategory);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? categories.length - 1
            : (index +
                (event.key === "ArrowRight" ? 1 : -1) +
                categories.length) %
              categories.length;
      selectCategory(categories[next].id);
      dialog.querySelectorAll("[data-library-category]")[next].focus();
    };
  });
  selectCategory(libraryCategory);
  const change = async (update) => {
    const original = structuredClone(state);
    try {
      update();
      await save();
      render();
      manageExercises();
      toast("Exercise library updated.");
    } catch (error) {
      state = original;
      toast(error.message);
    }
  };
  dialog.querySelector("#new-exercise-form").onsubmit = (event) => {
    event.preventDefault();
    change(() =>
      saveExercise(
        state,
        dialog.querySelector("#library-new-name").value,
        dialog.querySelector("#library-new-category").value,
      ),
    );
  };
  dialog.querySelectorAll("[data-library-exercise]").forEach((row) => {
    row.querySelector("[data-save-library-exercise]").onclick = () =>
      change(() =>
        saveExercise(
          state,
          row.querySelector("input").value,
          row.querySelector("select").value,
          row.dataset.libraryExercise,
        ),
      );
    row.querySelector("[data-delete-library-exercise]").onclick = () =>
      change(() => deleteExercise(state, row.dataset.libraryExercise));
  });
}

async function changeCategories(change) {
  const original = structuredClone(state);
  try {
    change();
    await save();
    manageCategories();
    toast("Categories updated.");
  } catch (error) {
    state = original;
    toast(error.message);
  }
}

function chooseExercise() {
  const known = [
    ...state.workouts.flatMap((w) => w.exercises || []),
    ...(state.active?.exercises || []),
  ];
  const categories = state.categories;
  let group = categories[0].id;
  const names = exerciseLibrary(state).map((e) => e.name);
  show(
    htmlTemplate("app-chooseExercise-2", [
      categories
        .map((c) =>
          htmlTemplate("exercise-category-tab", [esc(c.id), esc(c.label)]),
        )
        .join(""),
      categories
        .map((c) =>
          htmlTemplate("exercise-category-option", [esc(c.id), esc(c.label)]),
        )
        .join(""),
    ]),
  );
  const input = dialog.querySelector("#exercise-search");
  const update = () => {
    dialog.querySelector("#custom-exercise-category").value = group;
    dialog
      .querySelector("#exercise-options")
      .setAttribute("aria-labelledby", `${group}-tab`);
    dialog.querySelectorAll("[data-exercise-group]").forEach((tab) => {
      const selected = tab.dataset.exerciseGroup === group;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    dialog.querySelector("#exercise-options").innerHTML = names
      .filter(
        (name) =>
          categoryFor(
            state,
            name,
            known.findLast((e) => e.name.toLowerCase() === name.toLowerCase())
              ?.group,
          ) === group,
      )
      .filter((n) => n.toLowerCase().includes(input.value.toLowerCase()))
      .map((n) => htmlTemplate("app-chooseExercise-3", [esc(n), esc(n)]))
      .join("");
  };
  dialog.querySelectorAll("[data-exercise-group]").forEach((tab) => {
    tab.onclick = () => {
      group = tab.dataset.exerciseGroup;
      update();
    };
    tab.onkeydown = (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        return;
      event.preventDefault();
      const index = categories.findIndex((c) => c.id === group);
      group =
        categories[
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? categories.length - 1
              : (index +
                  (event.key === "ArrowRight" ? 1 : -1) +
                  categories.length) %
                categories.length
        ].id;
      update();
      dialog.querySelector(`[data-exercise-group="${group}"]`).focus();
    };
  });
  input.oninput = update;
  dialog.querySelector("#exercise-options").onclick = (e) => {
    const b = e.target.closest("[data-name]");
    if (b) addExercise(b.dataset.name, group);
  };
  dialog.querySelector("#custom-exercise").onclick = () => {
    if (input.value.trim())
      addExercise(
        input.value.trim(),
        dialog.querySelector("#custom-exercise-category").value,
      );
    else input.focus();
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && input.value.trim()) {
      e.preventDefault();
      addExercise(
        input.value.trim(),
        dialog.querySelector("#custom-exercise-category").value,
      );
    }
  });
  update();
  input.focus();
}
function addExercise(name, group = exerciseGroup(name)) {
  name = canonicalExerciseName(name);
  const libraryEntry = exerciseLibrary(state).find(
    (e) => e.name.toLowerCase() === name.toLowerCase(),
  );
  if (libraryEntry) {
    name = libraryEntry.name;
    group = libraryEntry.group;
  }
  const w = state.active;
  if (!w) return;
  const existing = w.exercises.find(
    (e) => e.name.toLowerCase() === name.toLowerCase(),
  );
  if (existing) {
    toast("That exercise is already in this workout.");
    return;
  }
  state.exerciseGroups[name.trim().toLowerCase()] = group;
  state.deletedExercises = (state.deletedExercises || []).filter(
    (key) => key !== name.toLowerCase(),
  );
  state.customExercises = [
    ...(state.customExercises || []).filter(
      (e) => e.name.toLowerCase() !== name.toLowerCase(),
    ),
    { name, group },
  ];
  const prior = lastExercise(
    state.workouts.filter((x) => x.id !== w.id),
    name,
    new Date(w.date + "T23:59:59.999").getTime(),
  );
  const priorSets = prior?.sets.filter((s) => s.done);
  w.exercises.push({
    id: id(),
    name,
    group,
    warmup: structuredClone(prior?.warmup || { kg: "", reps: "" }),
    machineConfig: prior?.machineConfig || "",
    sets: priorSets?.length
      ? priorSets.map((s) => ({ kg: s.kg, reps: s.reps, done: false }))
      : Array.from({ length: 3 }, () => ({ kg: "", reps: "", done: false })),
  });
  close();
  save();
  render();
}
function finish() {
  const w = state.active && structuredClone(state.active);
  if (!w) return;
  if (w.date > today()) {
    toast("Choose today or a past date.");
    return;
  }
  if (w.type === "gym") {
    for (const exercise of w.exercises) {
      for (const set of exercise.sets) {
        set.done = isCompleteSet(set);
        if (!set.done && (set.kg !== "" || set.reps !== "")) {
          toast("Fill in both weight and whole reps, or clear the unused set.");
          return;
        }
      }
    }
  }
  if (w.type === "gym" && !completedSets(w)) {
    toast("Complete at least one set before saving.");
    return;
  }
  if (
    w.type === "cardio" &&
    (!(Number(w.distance) > 0) || !(Number(w.duration) > 0))
  ) {
    toast("Enter a distance and duration greater than zero.");
    return;
  }
  if (!validateWorkout(w)) {
    toast("Check your workout: use valid weights, whole reps, and a date.");
    return;
  }
  const commit = async () => {
    const original = structuredClone(state);
    const finished = finishWorkout(w);
    const index = state.workouts.findIndex((x) => x.id === finished.id);
    if (index >= 0) state.workouts[index] = finished;
    else state.workouts.push(finished);
    state.active = null;
    state.editDrafts = (state.editDrafts || []).filter(
      (draft) => draft.id !== finished.id,
    );
    restUntil = 0;
    try {
      await save();
      location.hash = "history";
      render();
      toast("Workout saved. Nice work.");
    } catch {
      state = original;
      render();
    }
  };
  commit();
}
function tick() {
  const w = state.active;
  const el = document.querySelector("#elapsed");
  if (el && w) {
    const secs = w.editing
      ? w.elapsedSeconds || 0
      : Math.max(0, Math.floor((Date.now() - w.startedAt) / 1000));
    el.textContent = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  }
  const area = document.querySelector("#rest-area");
  if (area) {
    const remaining = Math.max(0, Math.ceil((restUntil - Date.now()) / 1000));
    area.innerHTML = remaining
      ? htmlTemplate("app-tick-4", [
          Math.floor(remaining / 60),
          String(remaining % 60).padStart(2, "0"),
        ])
      : "";
  }
}
document.addEventListener("input", (e) => {
  const target = e.target,
    w = state.active;
  if (!w || target.closest("dialog")) return;
  if (
    ["duration-hours", "duration-minutes", "duration-seconds"].includes(
      target.name,
    )
  ) {
    w.duration = durationMinutes(
      app.querySelector('[name="duration-hours"]').value,
      app.querySelector('[name="duration-minutes"]').value,
      app.querySelector('[name="duration-seconds"]').value,
    );
    save();
    document.querySelector("#pace").textContent =
      pace(w.distance, w.duration) + " min/km";
    return;
  }
  if (target.dataset.warmup) {
    const exercise = w.exercises.find(
      (x) => x.id === target.closest("[data-exercise]").dataset.exercise,
    );
    exercise.warmup ??= { kg: "", reps: "" };
    exercise.warmup[target.dataset.warmup] = target.value;
    save();
    return;
  }
  if (target.hasAttribute("data-machine-config")) {
    const exercise = w.exercises.find(
      (x) => x.id === target.closest("[data-exercise]").dataset.exercise,
    );
    exercise.machineConfig = target.value;
    save();
    return;
  }
  if (target.dataset.key && target.dataset.key !== "done") {
    const exercise = w.exercises.find(
      (x) => x.id === target.closest("[data-exercise]").dataset.exercise,
    );
    const set = exercise.sets[Number(target.dataset.set)];
    set[target.dataset.key] = target.value;
    set.done = isCompleteSet(set);
    save();
  } else if (
    target.name &&
    [
      "title",
      "notes",
      "warmup",
      "date",
      "distance",
      "duration",
      "incline",
      "activity",
    ].includes(target.name)
  ) {
    w[target.name] = target.value;
    save();
    if (document.querySelector("#pace"))
      document.querySelector("#pace").textContent =
        pace(w.distance, w.duration) + " min/km";
  }
});
document.addEventListener("change", (e) => {
  const t = e.target,
    w = state.active;
  if (t.name === "rest-seconds") {
    const seconds = t.valueAsNumber;
    if (!validRestSeconds(seconds)) {
      t.reportValidity();
      t.value = state.restSeconds ?? DEFAULT_REST_SECONDS;
      return;
    }
    state.restSeconds = seconds;
    save();
    return;
  }
  if (t.id === "history-filter") {
    historyFilter = t.value;
    document.querySelector("#history-list").innerHTML = historyRows(
      state.workouts.filter((x) => t.value === "all" || x.type === t.value),
    );
    return;
  }
  if (t.id === "import-file") {
    importBackup(t.files[0]);
    return;
  }
  if (w && ["date", "activity"].includes(t.name)) render();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const action = b.dataset.action,
    w = state.active,
    record = state.workouts.find((x) => x.id === b.dataset.id),
    exercise = w?.exercises?.find((x) => x.id === b.dataset.id);
  if (action === "close") close();
  else if (action === "toggle-exercise" && exercise) {
    const collapsed = !collapsedExercises.has(exercise.id);
    if (collapsed) collapsedExercises.add(exercise.id);
    else collapsedExercises.delete(exercise.id);
    b.setAttribute("aria-expanded", String(!collapsed));
    document.getElementById(b.getAttribute("aria-controls")).hidden = collapsed;
  } else if (action === "start") start(b.dataset.type);
  else if (action === "manage-categories") manageCategories();
  else if (action === "manage-exercises") manageExercises();
  else if (action === "pause") {
    pauseWorkout(state);
    restUntil = 0;
    save();
    render();
    toast("Workout paused. Resume it from the Workout tab.");
  } else if (action === "resume") {
    if (resumeWorkout(state, b.dataset.id)) {
      restUntil = 0;
      save();
      goWorkout();
    }
  } else if (action === "resume-saved" && record) {
    if (resumeSavedWorkout(state, record)) {
      restUntil = 0;
      save();
      goWorkout();
      toast("Workout resumed. Your existing sets are kept.");
    } else {
      toast(
        "You can resume today's workout within 5 minutes of saving. Use Edit for older sessions.",
      );
      render();
    }
  } else if (action === "category-picker-back") {
    if (state.active?.type === "gym") chooseExercise();
    else close();
  } else if (action === "add-exercise") chooseExercise();
  else if (action === "add-set" && exercise) {
    const prev = exercise.sets.at(-1);
    exercise.sets.push({
      kg: prev?.kg ?? "",
      reps: prev?.reps ?? "",
      done: false,
    });
    save();
    render();
  } else if (action === "remove-set" && exercise) {
    if (!exercise.sets.length) return;
    const remove = () => {
      exercise.sets.pop();
      save();
      render();
    };
    if (exercise.sets.at(-1).done)
      confirmAction(
        "Remove completed set?",
        "The last set will be removed from this workout.",
        "Remove set",
        remove,
      );
    else remove();
  } else if (action === "remove-exercise" && exercise)
    confirmAction(
      "Remove exercise?",
      `${esc(exercise.name)} and its sets will be removed from this workout.`,
      "Remove exercise",
      () => {
        w.exercises = w.exercises.filter((x) => x.id !== exercise.id);
        save();
        render();
      },
    );
  else if (action === "finish") finish();
  else if (action === "discard")
    confirmAction(
      w?.editing || w?.resumed
        ? "Cancel your changes?"
        : "Discard this workout?",
      w?.editing || w?.resumed
        ? "Your saved workout will stay as it was."
        : "This unfinished workout will be removed.",
      "Discard changes",
      () => {
        state.editDrafts = (state.editDrafts || []).filter(
          (draft) => draft.id !== w?.id,
        );
        state.active = null;
        restUntil = 0;
        save();
        render();
      },
    );
  else if (
    action === "start-rest" &&
    w?.type === "gym" &&
    !w.editing &&
    !w.manual &&
    (w.date === today() || w.resumed)
  ) {
    restUntil = Date.now() + (state.restSeconds ?? DEFAULT_REST_SECONDS) * 1000;
    tick();
    document.querySelector("#rest-area")?.scrollIntoView({ block: "nearest" });
  } else if (action === "skip-rest") {
    restUntil = 0;
    tick();
  } else if (action === "view" && record) show(workoutDetail(record));
  else if (action === "delete" && record)
    confirmAction(
      "Delete this workout?",
      `${esc(record.title)} will be removed from your history.`,
      "Delete workout",
      () => {
        state.workouts = state.workouts.filter((x) => x.id !== record.id);
        state.pausedWorkouts = (state.pausedWorkouts || []).filter(
          (draft) => draft.id !== record.id,
        );
        state.editDrafts = (state.editDrafts || []).filter(
          (draft) => draft.id !== record.id,
        );
        if (
          (state.active?.editing || state.active?.resumed) &&
          state.active.id === record.id
        )
          state.active = null;
        save();
        render();
      },
    );
  else if ((action === "edit" || action === "repeat") && record) {
    if (action === "edit") {
      openWorkoutEdit(state, record);
      restUntil = 0;
    } else {
      pauseWorkout(state);
      state.active = repeatWorkout(record);
    }
    save();
    goWorkout();
  } else if (action === "log") {
    show(
      htmlTemplate("app-view-5", [
        field("Date", "past-date", today(), "date", `max="${today()}"`),
      ]),
    );
    for (const type of ["gym", "cardio"])
      dialog.querySelector("#past-" + type).onclick = () => {
        const date = dialog.querySelector("[name=past-date]").value;
        if (!date || date > today()) {
          toast("Choose today or a past date.");
          return;
        }
        close();
        start(type, date);
      };
  } else if (action === "export") exportBackup();
});
function exportBackup() {
  const data = {
    app: "repanda",
    version: 1,
    exportedAt: new Date().toISOString(),
    ...state,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `repanda-backup-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Backup download started.");
}
async function importBackup(file) {
  if (!file) return;
  try {
    if (file.size > 10000000)
      throw new Error("Please choose a backup smaller than 10 MB.");
    const data = validateBackup(JSON.parse(await file.text()));
    confirmAction(
      "Import this backup?",
      `${data.workouts.length} saved workouts found. Existing workouts with matching IDs will be kept.`,
      "Import workouts",
      async () => {
        const original = structuredClone(state);
        const merged = mergeBackup(state, data);
        state = initialiseCategories(merged.state);
        combineExerciseAliases(state);
        try {
          await save();
          render();
          toast(`Imported ${merged.imported} workouts.`);
        } catch {
          state = original;
          render();
        }
      },
    );
  } catch (error) {
    toast(
      error instanceof SyntaxError
        ? "That file is not valid JSON."
        : error.message,
    );
  } finally {
    const input = document.querySelector("#import-file");
    if (input) input.value = "";
  }
}
window.addEventListener("hashchange", render);
window.addEventListener("pagehide", () => {
  if (state.active) save();
});
setInterval(tick, 1000);
try {
  state = initialiseCategories(await readState());
  render();
} catch {
  app.innerHTML = htmlTemplate("app-view-6");
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
