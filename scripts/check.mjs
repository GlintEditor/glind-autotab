import { readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const lists = ["events", "effects", "conditions", "expressions", "sections", "structures", "functions", "types"];
const known = new Set(["$schema", "name", "addon", "version", "description", "snippets", ...lists]);
const MAX = 5 * 1024 * 1024;
const problems = [];

function balanced(pattern) {
  const open = [];
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "\\") i++;
    else if (c === "<") {
      const end = pattern.indexOf(">", i);
      if (end > 0) i = end;
    } else if (c === "[" || c === "(") open.push(c === "[" ? "]" : ")");
    else if ((c === "]" || c === ")") && open.pop() !== c) return false;
  }
  return !open.length;
}

const isText = (value) => typeof value === "string" && value.trim() !== "";

function checkEntry(entry, list, where, say) {
  if (typeof entry === "string") entry = { patterns: [entry] };
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return say(`${where} has to be a text or an object.`);
  const patterns = entry.patterns ?? (list === "types" ? [entry.name] : undefined);
  if (!Array.isArray(patterns) || !patterns.length || !patterns.every(isText)) return say(`${where} needs "patterns", a list of texts.`);
  if (entry.values !== undefined && !(Array.isArray(entry.values) && entry.values.every(isText))) say(`${where}: "values" has to be a list of texts.`);
  for (const key of ["name", "description", "example", "returns"]) if (entry[key] !== undefined && typeof entry[key] !== "string") say(`${where}: "${key}" has to be a text.`);
  if (list !== "types" && list !== "functions") for (const pattern of patterns) if (!balanced(pattern)) say(`${where}: The brackets in “${pattern}” don't match.`);
}

const files = [...readdirSync(new URL("addons/", root), { recursive: true }).map((file) => `addons/${String(file).replaceAll("\\", "/")}`).filter((file) => /\.\w+$/.test(file)), "template.json"];
const names = new Map();

for (const file of files) {
  const say = (text) => problems.push(`${file}: ${text}`);
  if (!file.endsWith(".json")) {
    say("Only .json files belong here.");
    continue;
  }
  const source = readFileSync(new URL(file, root), "utf8");
  if (Buffer.byteLength(source) > MAX) say("The file is larger than 5 MB.");
  let data;
  try {
    data = JSON.parse(source);
  } catch (error) {
    say(`Invalid JSON: ${error.message}`);
    continue;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    say("The file has to start with {.");
    continue;
  }
  for (const key of Object.keys(data)) if (!known.has(key)) say(`"${key}" is unknown. Allowed are: ${[...known].join(", ")}.`);
  if (!isText(data.name)) say('"name" is missing.');
  else if (file !== "template.json") {
    const name = data.name.trim().toLowerCase();
    if (names.has(name)) say(`“${data.name}” already exists in ${names.get(name)}.`);
    names.set(name, file);
    if (name !== "skript" && !isText(data.addon)) say('"addon" is missing. It is the plugin name from its plugin.yml.');
  }
  for (const list of lists) {
    if (data[list] === undefined) continue;
    if (!Array.isArray(data[list])) say(`"${list}" has to be a list.`);
    else data[list].forEach((entry, i) => checkEntry(entry, list, `${list}, entry ${i + 1}`, say));
  }
  if (data.snippets !== undefined && !Array.isArray(data.snippets)) say('"snippets" has to be a list.');
  else for (const [i, snippet] of (data.snippets ?? []).entries()) if (!isText(snippet?.label) || !(isText(snippet.insert) || (Array.isArray(snippet.insert) && snippet.insert.every((line) => typeof line === "string")))) say(`snippets, entry ${i + 1} needs "label" and "insert".`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${files.length} files are valid.`);
