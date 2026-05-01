// Extension entry point. Registers the `turin.*` commands and wires
// the loader / anchor resolver / UI together. State lives at module
// level — vscode keeps the extension host alive between command
// invocations, so a single ambient `state` works fine.

import * as vscode from 'vscode';
import * as path from 'path';
import * as tour from './tour';
import * as anchor from './anchor';
import * as ui from './ui';

interface State {
    tour: tour.Tour;
    index: number; // 1-based
}

let state: State | undefined;

export function activate(context: vscode.ExtensionContext) {
    const cmd = (id: string, handler: (...args: any[]) => any) =>
        context.subscriptions.push(vscode.commands.registerCommand(id, handler));

    cmd('turin.start', start);
    cmd('turin.next',  next);
    cmd('turin.prev',  prev);
    cmd('turin.goto',  gotoStop);
    cmd('turin.quit',  quit);
    cmd('turin.list',  list);

    context.subscriptions.push({ dispose: () => ui.disposeHighlight() });
}

export function deactivate() {
    ui.closeCommentary();
    ui.disposeHighlight();
}

async function start() {
    if (state) {
        await quit();
    }

    const startDir =
        vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
        ?? (vscode.window.activeTextEditor
            ? path.dirname(vscode.window.activeTextEditor.document.uri.fsPath)
            : undefined);

    if (!startDir) {
        vscode.window.showErrorMessage('turin: no workspace or active file to search from');
        return;
    }

    const turinDir = await tour.findDir(startDir);
    if (!turinDir) {
        vscode.window.showErrorMessage('turin: no .turin/ directory found upward from workspace');
        return;
    }

    let loaded: tour.Tour;
    try {
        loaded = await tour.load(turinDir);
    } catch (e: any) {
        vscode.window.showErrorMessage(`turin: ${e?.message ?? e}`);
        return;
    }

    if (loaded.stops.length === 0) {
        vscode.window.showWarningMessage('turin: tour has no stops');
        return;
    }

    state = { tour: loaded, index: 1 };
    await display();
}

async function display() {
    if (!state) return;
    const stop = state.tour.stops[state.index - 1];
    const fm = stop.frontmatter;

    const sourcePath = path.join(state.tour.projectRoot, fm.file ?? '');
    const doc = await vscode.workspace.openTextDocument(sourcePath);
    const editor = await vscode.window.showTextDocument(doc, { preview: false });

    const resolution = anchor.resolve(fm.anchor, doc);
    if (resolution.line !== undefined) {
        const line = Math.max(0, Math.min(resolution.line - 1, doc.lineCount - 1));
        const pos = new vscode.Position(line, 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(
            new vscode.Range(pos, pos),
            vscode.TextEditorRevealType.InCenter,
        );
        ui.applyHighlight(editor, line + 1, fm.highlight?.lines ?? 1);
    } else {
        ui.clearHighlight(editor);
    }

    const title = `[${state.index}/${state.tour.stops.length}] ${fm.title ?? stop.filename}`;
    ui.showCommentary(title, stop.body, resolution.warning);
}

async function next() {
    if (!state) return;
    if (state.index < state.tour.stops.length) {
        clearHighlightInActiveEditor();
        state.index += 1;
        await display();
    }
}

async function prev() {
    if (!state) return;
    if (state.index > 1) {
        clearHighlightInActiveEditor();
        state.index -= 1;
        await display();
    }
}

async function gotoStop() {
    if (!state) return;
    const len = state.tour.stops.length;
    const input = await vscode.window.showInputBox({
        prompt: `Stop number (1..${len})`,
        validateInput: (s) => {
            const n = Number(s);
            return Number.isInteger(n) && n >= 1 && n <= len ? null : `must be in 1..${len}`;
        },
    });
    if (input === undefined) return;
    clearHighlightInActiveEditor();
    state.index = Number(input);
    await display();
}

async function quit() {
    if (!state) return;
    clearHighlightInActiveEditor();
    ui.closeCommentary();
    state = undefined;
}

async function list() {
    if (!state) {
        vscode.window.showWarningMessage('turin: no active tour');
        return;
    }
    const items = state.tour.stops.map((s, i) => ({
        label: `${i + 1 === state!.index ? '$(arrow-right)' : '   '} ${i + 1}. ${s.frontmatter.title ?? s.filename}`,
        description: s.frontmatter.file,
        index: i + 1,
    }));
    const picked = await vscode.window.showQuickPick(items, {
        placeHolder: 'Pick a stop',
    });
    if (picked && state) {
        clearHighlightInActiveEditor();
        state.index = picked.index;
        await display();
    }
}

function clearHighlightInActiveEditor() {
    const ed = vscode.window.activeTextEditor;
    if (ed) ui.clearHighlight(ed);
}
