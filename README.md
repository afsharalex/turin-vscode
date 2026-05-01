# Turin (VS Code)

Play guided tours of a codebase from inside VS Code.

A tour is a sequence of stops; each stop points at a location in the project and carries a markdown commentary body. The extension opens the source file for the current stop, jumps the cursor to the resolved location, decorates the relevant region, and shows the commentary in a webview panel beside the editor.

This is the VS Code editor integration for [Turin](https://github.com/afsharalex/turin).

## Requirements

- VS Code 1.85+
- Node 20+

## Installation

This extension is not published on the VS Code Marketplace yet. Install or run it manually from this repository.

For development, open this directory in VS Code and press `F5`. VS Code launches an Extension Development Host with Turin loaded.

To install it into your normal VS Code profile, build a `.vsix` package:

```sh
npm install
npm run compile
npx @vscode/vsce package
code --install-extension turin-0.1.0.vsix
```

If the generated filename differs, use the `.vsix` filename printed by the package command.

## Development

```sh
npm install
npm run watch
```

`npm run watch` runs the TypeScript compiler in watch mode for iterative development.

## Commands

All commands are available from the command palette (`Cmd+Shift+P` / `Ctrl+Shift+P`):

| Command                   | Behavior                                                            |
| ------------------------- | ------------------------------------------------------------------- |
| `Turin: Start tour`       | Locate `.turin/` upward from the workspace, load it, jump to stop 1. |
| `Turin: Next stop`        | Advance to the next stop.                                           |
| `Turin: Previous stop`    | Retreat to the previous stop.                                       |
| `Turin: Go to stop…`      | Prompt for an index and jump to that stop.                          |
| `Turin: Quit tour`        | Close the panel, remove decorations, end the session.               |
| `Turin: List stops`       | Quick-pick over every stop; selection navigates to it.              |

To bind keys, add entries to `keybindings.json`, for example:

```json
[
  { "key": "ctrl+alt+]", "command": "turin.next", "when": "editorTextFocus" },
  { "key": "ctrl+alt+[", "command": "turin.prev", "when": "editorTextFocus" }
]
```

## Tour format

Tours live in `.turin/` at the project root:

```
<project-root>/
└── .turin/
    ├── tour.json     # ordered list of stop filenames + tour metadata
    ├── entry.md      # one stop
    ├── dispatch.md   # one stop
    └── buffer.md     # one stop
```

`tour.json`:

```json
{
  "tour": {
    "title": "Lexer architecture",
    "description": "How the hand-written lexer feeds the streaming parser."
  },
  "stops": [
    "entry.md",
    "dispatch.md",
    "buffer.md"
  ]
}
```

A stop file is markdown with TOML frontmatter:

```markdown
---
id = "entry"
file = "src/parser/lexer.rs"
anchor = { kind = "pattern", value = "fn tokenize" }
title = "Entry point"
highlight = { lines = 8 }
---

The lexer is hand-written rather than generated.
Note how it returns an iterator instead of a Vec —
this matters later for the streaming parser.
```

### Anchor kinds

- `{ kind = "line", value = N }` — go to that line directly.
- `{ kind = "pattern", value = "..." }` — JavaScript regex; first matching line wins.
- `{ kind = "treesitter", query = "..." }` — VS Code does not expose tree-sitter directly, so the extension falls back to extracting the longest double-quoted literal from the query (typically the captured identifier from `(#eq? @cap "name")`) and matching it as a literal substring. The commentary panel surfaces a yellow warning whenever this fallback runs, so it's clear the query is not being honored exactly.

### Highlight

`highlight = { lines = N }` decorates N lines starting at the resolved anchor.

## Configuration

| Setting                       | Default                          | Description                              |
| ----------------------------- | -------------------------------- | ---------------------------------------- |
| `turin.highlight.background`  | `rgba(58, 58, 78, 0.55)`         | Background color for the anchor region.  |

## Layout

```
turin-vscode/
├── package.json          -- extension manifest, command/setting contributions
├── tsconfig.json
├── .vscodeignore         -- exclude src/, tsconfig from the published .vsix
└── src/
    ├── extension.ts      -- activate(), command handlers, state
    ├── tour.ts           -- locate `.turin/`, load tour.json + stop files
    ├── stop.ts           -- parse markdown + TOML frontmatter
    ├── anchor.ts         -- resolve line / pattern / treesitter anchors
    └── ui.ts             -- webview panel + per-line decorations
```
