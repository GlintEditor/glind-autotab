import { writeFileSync } from "node:fs";

const DOCS = process.argv[2] ?? "https://docs.skriptlang.org/docs.json";
const MINECRAFT = "https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data";

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

const plain = (text) => text.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\n{2,}/g, "\n").trim();
const short = (text, length) => (text.length > length ? text.slice(0, length).trimEnd() + " …" : text);

const names = (list) => [...new Set(list.map((entry) => entry.displayName.toLowerCase()))].sort();

const docs = await json(DOCS);
const { pc } = await json(`${MINECRAFT}/dataPaths.json`);
const newest = Object.values(pc).at(-1);
const items = names((await json(`${MINECRAFT}/${newest.items}/items.json`)).filter((item) => item.name !== "air"));
const entities = names((await json(`${MINECRAFT}/${newest.entities}/entities.json`)));

function entry(source, patterns) {
  const description = short(plain([source.description ?? []].flat().join("\n")), 400);
  const example = short([source.examples ?? []].flat()[0]?.trim() ?? "", 500);
  return {
    name: source.name,
    patterns: patterns ?? source.patterns,
    ...(source.returns?.name ? { returns: source.returns.name.toLowerCase() } : {}),
    ...(description ? { description } : {}),
    ...(example ? { example } : {}),
  };
}

const usable = (list) => (list ?? []).filter((source) => !source.deprecated && source.patterns?.length);

function values({ name, patterns }) {
  if (name === "Item Type") return items;
  if (["Entity Type", "Entity Data"].includes(name)) return entities;
  if (patterns?.length !== 1 || /[<>"]|\bsee\b/i.test(patterns[0])) return [];
  const list = patterns[0].split(/,\s*(?:and\s+)?/).flatMap((value) => value.split("/")).map((value) => value.replace(/\s*\(non-functional\)$/, "").trim());
  return list.length > 1 && list.every((value) => value && value.length <= 60 && /^[\w' +:.-]+$/.test(value)) ? [...new Set(list)].sort() : [];
}

const events = usable(docs.events).map((source) => ({
  ...entry(source, source.patterns.map((pattern) => (/^(at|every) /.test(pattern) ? pattern : `on ${pattern.replace(/^\[on\] /, "")}`))),
  ...(source.eventValues?.length ? { values: [...new Set(source.eventValues.map((value) => value.name))] } : {}),
}));

const own = usable(docs.sections).map((source) => ({ ...source, patterns: source.patterns.filter((pattern) => !/^(\[parse\] if|else|then)|</.test(pattern)) })).filter((source) => source.patterns.length);
const isSection = (source) => source.id.startsWith("Sec");

const result = {
  name: "Skript",
  version: docs.source.version,
  description: `Everything built into Skript ${docs.source.version}`,
  events,
  effects: [...usable(docs.effects), ...own.filter((source) => !isSection(source))].map((source) => entry(source)),
  conditions: usable(docs.conditions).map((source) => entry(source)),
  expressions: [
    { name: "Common", patterns: ["player", "all players", "victim", "attacker", "console", "loop-value", "loop-index", "loop-player", "loop-block", "loop-entity", "arg-1", "arg-2"] },
    ...usable(docs.expressions).filter((source) => source.id !== "ExprArithmetic").map((source) => entry(source)),
  ],
  sections: own.filter(isSection).map((source) => entry(source)),
  structures: usable(docs.structures).filter((source) => !source.patterns.some((pattern) => /[<%]/.test(pattern))).map((source) => entry(source)),
  functions: usable(docs.functions).map((source) => entry(source)),
  types: docs.types.map((source) => ({ name: source.name.toLowerCase(), values: values(source) })),
  snippets: [
    { label: "command", description: "New command", top: true, insert: ["command /${1:name}:", "\tpermission: ${2:server.name}", "\ttrigger:", "\t\t$0"] },
    { label: "command with argument", description: "Command that takes a player", top: true, insert: ["command /${1:name} <${2:player}>:", "\ttrigger:", "\t\t$0"] },
    { label: "function", description: "New function", top: true, insert: ["function ${1:name}(${2:p}: ${3:player}):", "\t$0"] },
    { label: "function with return value", description: "Function that returns a value", top: true, insert: ["function ${1:name}(${2:p}: ${3:player}) :: ${4:number}:", "\treturn $0"] },
    { label: "options", description: "Fixed values for the whole script", top: true, insert: ["options:", "\t${1:prefix}: $0"] },
    { label: "variables", description: "Default values for variables", top: true, insert: ["variables:", "\t{${1:name}} = $0"] },
    { label: "if", description: "If a condition is true", insert: ["if ${1:condition}:", "\t$0"] },
    { label: "if else", description: "If, otherwise", insert: ["if ${1:condition}:", "\t$2", "else:", "\t$0"] },
    { label: "else", description: "Otherwise", insert: ["else:", "\t$0"] },
    { label: "else if", description: "Otherwise, if", insert: ["else if ${1:condition}:", "\t$0"] },
    { label: "loop all players", description: "For every player", insert: ["loop all players:", "\t$0"] },
    { label: "loop times", description: "Repeat several times", insert: ["loop ${1:10} times:", "\t$0"] },
    { label: "loop list", description: "For every value in a list", insert: ["loop {${1:list}::*}:", "\t$0"] },
    { label: "while", description: "As long as a condition is true", insert: ["while ${1:condition}:", "\t$0"] },
  ],
};

writeFileSync(new URL("../addons/skript.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
console.log(`Skript ${result.version}: ${["events", "effects", "conditions", "expressions", "sections", "structures", "functions", "types"].map((key) => `${result[key].length} ${key}`).join(", ")}`);
