export function installSetReordering(root, move) {
  let drag;
  const clear = () => {
    root
      .querySelectorAll(".dragging-set, .set-drop-target")
      .forEach((row) =>
        row.classList.remove("dragging-set", "set-drop-target"),
      );
    drag = null;
  };
  root.addEventListener("pointerdown", (event) => {
    const handle = event.target.closest("[data-drag-set]");
    if (!handle || event.button !== 0) return;
    event.preventDefault();
    const row = handle.closest("[data-row-index]");
    drag = {
      handle,
      row,
      exercise: row.closest("[data-exercise]").dataset.exercise,
      from: Number(row.dataset.rowIndex),
      to: Number(row.dataset.rowIndex),
      x: event.clientX,
      y: event.clientY,
      active: false,
      pointer: event.pointerId,
    };
    handle.setPointerCapture(event.pointerId);
  });
  root.addEventListener("pointermove", (event) => {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (
      Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6 &&
      !drag.active
    )
      return;
    drag.active = true;
    drag.row.classList.add("dragging-set");
    const row = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest("[data-row-index]");
    root
      .querySelectorAll(".set-drop-target")
      .forEach((r) => r.classList.remove("set-drop-target"));
    drag.to = drag.from;
    if (row?.closest("[data-exercise]").dataset.exercise === drag.exercise) {
      drag.to = Number(row.dataset.rowIndex);
      row.classList.add("set-drop-target");
    }
    if (event.clientY > window.innerHeight - 90) window.scrollBy(0, 10);
    else if (event.clientY < 100) window.scrollBy(0, -10);
  });
  root.addEventListener("pointerup", (event) => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const { exercise, from, to, active } = drag;
    clear();
    if (active && from !== to) move(exercise, from, to);
  });
  root.addEventListener("pointercancel", clear);
  root.addEventListener("lostpointercapture", clear);
  root.addEventListener("keydown", (event) => {
    const handle = event.target.closest("[data-drag-set]");
    if (!handle || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const row = handle.closest("[data-row-index]");
    const from = Number(row.dataset.rowIndex);
    move(
      row.closest("[data-exercise]").dataset.exercise,
      from,
      from + (event.key === "ArrowUp" ? -1 : 1),
    );
  });
}
