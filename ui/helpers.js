import { htmlTemplate } from "./templates.js";
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const dateLabel = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
export const field = (label, name, value, type = "text", extra = "") =>
  htmlTemplate("ui-helpers-view-1", [label, name, type, esc(value), extra]);
export const empty = (heading, body) =>
  htmlTemplate("ui-helpers-view-2", [heading, body]);
