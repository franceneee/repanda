// Keep markup in index.html. Slots receive escaped text or rendered templates;
// replacing once prevents user text containing another slot from being expanded.
let templateSource;

export function setTemplateSource(source) {
  templateSource = source;
}

export function htmlTemplate(name, values = []) {
  const markup =
    typeof document === "undefined"
      ? templateSource?.match(
          new RegExp(
            `<script type="text/html" id="${name}">([\\s\\S]*?)<\\/script>`,
          ),
        )?.[1]
      : document.getElementById(name)?.textContent;
  if (markup === undefined) throw new Error(`Missing HTML template: ${name}`);
  return markup
    .trim()
    .replace(/\{\{(\d+)\}\}/g, (_, index) => values[index] ?? "");
}
