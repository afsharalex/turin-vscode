// Parse stop files: markdown with TOML frontmatter delimited by `---` lines.
//
// The frontmatter schema we recognize:
//
//   id        = "..."        (optional)
//   file      = "..."        (required) source file relative to project root
//   title     = "..."        (optional)
//   anchor    = { kind = "line"|"pattern"|"treesitter",
//                 value = "..." or N,    (line | pattern)
//                 query = "..." }        (treesitter)
//   highlight = { lines = N }            (optional)
//
// A general TOML parser isn't pulled in — the schema is fixed, so a
// handful of focused regexes cover every field we actually read.

import * as fs from 'fs/promises';

export interface Anchor {
    kind?: string;
    valueStr?: string;
    valueNum?: number;
    query?: string;
}

export interface Highlight {
    lines?: number;
}

export interface StopFrontmatter {
    id?: string;
    file?: string;
    title?: string;
    anchor?: Anchor;
    highlight?: Highlight;
}

export interface ParsedStop {
    frontmatter: StopFrontmatter;
    body: string;
}

export async function parse(path: string): Promise<ParsedStop> {
    const content = await fs.readFile(path, 'utf-8');
    const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!m) {
        throw new Error(`turin: missing \`---\` frontmatter delimiters in ${path}`);
    }
    const [, fmText, body] = m;
    return { frontmatter: parseFrontmatter(fmText), body };
}

export function parseFrontmatter(text: string): StopFrontmatter {
    const fm: StopFrontmatter = {};

    fm.id    = capture(text, /id\s*=\s*"([^"]*)"/);
    fm.file  = capture(text, /file\s*=\s*"([^"]*)"/);
    fm.title = capture(text, /title\s*=\s*"([^"]*)"/);

    const anchorBlock = capture(text, /anchor\s*=\s*({[^}]+})/);
    if (anchorBlock) {
        const valueNumStr = capture(anchorBlock, /value\s*=\s*(-?\d+)/);
        fm.anchor = {
            kind:     capture(anchorBlock, /kind\s*=\s*"([^"]+)"/),
            valueStr: capture(anchorBlock, /value\s*=\s*"([^"]*)"/),
            valueNum: valueNumStr !== undefined ? Number(valueNumStr) : undefined,
            query:    capture(anchorBlock, /query\s*=\s*"([^"]+)"/),
        };
    }

    const highlightBlock = capture(text, /highlight\s*=\s*({[^}]+})/);
    if (highlightBlock) {
        const linesStr = capture(highlightBlock, /lines\s*=\s*(\d+)/);
        fm.highlight = { lines: linesStr !== undefined ? Number(linesStr) : undefined };
    }

    return fm;
}

function capture(s: string, re: RegExp): string | undefined {
    const m = s.match(re);
    return m ? m[1] : undefined;
}
