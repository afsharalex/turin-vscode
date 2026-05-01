// Webview commentary panel + per-line decorations for the source highlight.

import * as vscode from 'vscode';

let highlightDecoration: vscode.TextEditorDecorationType | undefined;
let panel: vscode.WebviewPanel | undefined;

function ensureDecoration(): vscode.TextEditorDecorationType {
    if (!highlightDecoration) {
        const cfg = vscode.workspace.getConfiguration('turin');
        const bg = cfg.get<string>('highlight.background', 'rgba(58, 58, 78, 0.55)');
        highlightDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: bg,
            isWholeLine: true,
        });
    }
    return highlightDecoration;
}

export function applyHighlight(editor: vscode.TextEditor, line: number, nLines: number) {
    const dec = ensureDecoration();
    const total = editor.document.lineCount;
    const start = Math.max(0, line - 1);
    const end = Math.min(total, start + Math.max(1, nLines));
    const ranges: vscode.Range[] = [];
    for (let i = start; i < end; i++) {
        ranges.push(editor.document.lineAt(i).range);
    }
    editor.setDecorations(dec, ranges);
}

export function clearHighlight(editor?: vscode.TextEditor) {
    if (highlightDecoration && editor) {
        editor.setDecorations(highlightDecoration, []);
    }
}

export function disposeHighlight() {
    if (highlightDecoration) {
        highlightDecoration.dispose();
        highlightDecoration = undefined;
    }
}

export function showCommentary(title: string, body: string, warning?: string) {
    if (!panel) {
        panel = vscode.window.createWebviewPanel(
            'turinCommentary',
            'Turin',
            { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
            { enableScripts: false, retainContextWhenHidden: true },
        );
        panel.onDidDispose(() => { panel = undefined; });
    }
    panel.title = title;
    panel.webview.html = renderHtml(title, body, warning);
}

export function closeCommentary() {
    if (panel) {
        panel.dispose();
        panel = undefined;
    }
}

function escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    } as Record<string, string>)[c]);
}

/// Minimal markdown-ish rendering: paragraphs split on blank lines, single
/// newlines become <br>. No tables, lists, code blocks. Intentionally
/// dependency-free; consumers who want richer output can replace this.
function renderMarkdown(body: string): string {
    return body
        .split(/\n{2,}/)
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
        .join('\n');
}

function renderHtml(title: string, body: string, warning?: string): string {
    const warningBlock = warning
        ? `<div class="warning">! ${escapeHtml(warning)}</div>`
        : '';
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
    body { font-family: var(--vscode-font-family); padding: 1em 1.2em; line-height: 1.5; color: var(--vscode-foreground); }
    h1 { font-size: 1.15em; border-bottom: 1px solid var(--vscode-panel-border); padding-bottom: 0.4em; margin-top: 0; }
    p { margin: 0.6em 0; }
    .warning {
        background: var(--vscode-inputValidation-warningBackground, #553);
        color: var(--vscode-inputValidation-warningForeground, inherit);
        padding: 0.5em 0.8em;
        border-left: 3px solid var(--vscode-inputValidation-warningBorder, #d4a017);
        margin-bottom: 1em;
        font-size: 0.9em;
    }
</style>
</head>
<body>
${warningBlock}
<h1>${escapeHtml(title)}</h1>
${renderMarkdown(body)}
</body>
</html>`;
}
