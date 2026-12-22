# glind-autotab

The completions for Skript Editor. Every file in `addons` describes the syntax of one Skript addon.
As soon as something lands on `master`, the app shows a button that loads the new version.

## Add an addon

1. Copy `template.json` to `addons/youraddon.json`.
2. Fill in the syntax. You can take the patterns straight from the addon's documentation.
3. Check the file with `node scripts/check.mjs` and open a pull request. The check also runs there automatically.

## Fields

| Field | Meaning |
| --- | --- |
| `name` | Name of the addon, required |
| `addon` | Plugin name from its `plugin.yml`, required. If a server has other addons but not this one, the editor hides the entry. |
| `version`, `description` | Version and short description |
| `events`, `effects`, `conditions`, `expressions`, `sections`, `structures`, `functions` | Lists of syntax |
| `types` | Custom types, with `values` for fixed values such as `creative` |
| `snippets` | Templates with `label` and `insert`. `${1:text}` is a placeholder, `$0` the final cursor position. |

An entry is either a text or an object:

```json
{
  "name": "Mana",
  "patterns": ["[the] mana of %players%", "%players%'[s] mana"],
  "returns": "number",
  "description": "How much mana a player has.",
  "example": "set mana of player to 10"
}
```

- `returns` is the type an expression returns. Matching expressions are then ranked higher.
- `values` are the event values (`event-player`) for events and the allowed values for types.

## Patterns

| Syntax | Meaning |
| --- | --- |
| `%player%` | Placeholder |
| `[the]` | Optional |
| `(a\|b)` | One of these |
| `\(` | A literal bracket |

## Skript itself

`addons/skript.json` is generated from the official Skript docs. Run `node scripts/skript.mjs` after a new Skript release.
Manual changes to it are overwritten, make them in `scripts/skript.mjs` instead.

Sources: [SkriptLang/skript-docs](https://github.com/SkriptLang/skript-docs) (GPL-3.0) and [PrismarineJS/minecraft-data](https://github.com/PrismarineJS/minecraft-data) (MIT). Because of the Skript docs, this repository is licensed under GPL-3.0.
