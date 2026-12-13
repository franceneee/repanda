import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlTemplate } from "../ui/templates.js";
import { field } from "../ui/helpers.js";

test("template values are substituted once and input values stay escaped", () => {
  const html = field("Name", "title", '{{0}}"<img src=x>');
  assert.ok(html.includes("{{0}}&quot;&lt;img src=x&gt;"));
  assert.ok(!html.includes("<img"));
});

test("missing templates report a clear error", () => {
  assert.throws(
    () => htmlTemplate("missing-template"),
    /Missing HTML template/,
  );
});
