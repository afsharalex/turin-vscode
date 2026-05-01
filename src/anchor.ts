// Resolve an anchor against a TextDocument. Returns a 1-based line number
// and an optional warning to surface in the commentary panel.
//
// `line`    — directly use the integer.
// `pattern` — JavaScript regex; first matching line wins.
// `treesitter` — vscode does not expose tree-sitter directly, so we fall
//   back to extracting the longest double-quoted literal from the query
//   (typically the captured identifier from `(#eq? @cap "name")`) and
//   matching it as a literal substring. A warning is always returned in
//   this case so the user knows the query is not being honored exactly.

import * as vscode from 'vscode';
import { Anchor } from './stop';

export interface Resolution {
    line?: number;
    warning?: string;
}

export function resolve(anchor: Anchor | undefined, document: vscode.TextDocument): Resolution {
    if (!anchor || !anchor.kind) {
        return {};
    }

    if (anchor.kind === 'line') {
        return { line: anchor.valueNum };
    }

    if (anchor.kind === 'pattern') {
        const pat = anchor.valueStr;
        if (!pat) return {};
        let re: RegExp;
        try {
            re = new RegExp(pat);
        } catch {
            return { warning: `pattern \`${pat}\` is not a valid JavaScript regex` };
        }
        for (let i = 0; i < document.lineCount; i++) {
            if (re.test(document.lineAt(i).text)) {
                return { line: i + 1 };
            }
        }
        return {};
    }

    if (anchor.kind === 'treesitter') {
        const literals = extractQueryLiterals(anchor.query ?? '');
        const needle = literals.sort((a, b) => b.length - a.length)[0];
        if (!needle) {
            return {
                warning: 'tree-sitter not supported in vscode, and no quoted literal in query for fallback',
            };
        }
        for (let i = 0; i < document.lineCount; i++) {
            if (document.lineAt(i).text.includes(needle)) {
                return {
                    line: i + 1,
                    warning: `tree-sitter not supported in vscode — fell back to literal match on "${needle}"`,
                };
            }
        }
        return {
            warning: `tree-sitter not supported in vscode and "${needle}" not found in file`,
        };
    }

    return { warning: `unknown anchor kind: ${anchor.kind}` };
}

/// Pull every double-quoted substring out of a tree-sitter query.
/// Backslash-escaped quotes inside strings are honored.
function extractQueryLiterals(query: string): string[] {
    const result: string[] = [];
    const re = /"((?:[^"\\]|\\.)*)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(query)) !== null) {
        result.push(m[1]);
    }
    return result;
}
