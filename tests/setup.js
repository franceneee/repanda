import { readFileSync } from "node:fs";
import { setTemplateSource } from "../ui/templates.js";

setTemplateSource(
  readFileSync(new URL("../index.html", import.meta.url), "utf8"),
);
