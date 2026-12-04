import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as vscode from './__stubs__/vscode';
import { registerSingleClickEdit } from './cellFocus';

const _origExecuteCommand = vscode.commands.executeCommand;

describe('cellFocus', () => {
  let callArgs: Array<{ command: string; args: any[] }> = [];

  beforeEach(() => {
    callArgs = [];
    vi.useFakeTimers();
    vscode.window.onDidChangeNotebookEditorSelection.reset();
    vscode.window._activeNotebookEditor = undefined;
    vscode.commands.executeCommand = (command: string, ...args: any[]) => {
      callArgs.push({ command, args });
      return _origExecuteCommand(command, ...args);
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function makeNotebook(notebookType: string): any {
    return {
      notebookType,
      cellAt: (i: number) => ({
        index: i,
        kind: 1,
        document: { uri: { toString: () => `cell://${i}` }, getText: () => '# heading' },
      }),
      cellCount: 10,
      uri: { toString: () => 'file:///test.md' },
    };
  }

  function fireSelection(
    notebookType: string,
    opts: {
      selections?: Array<{ start: number; end: number; isEmpty: boolean }>;
      cellKind?: number;
      cellCount?: number;
      cellText?: string;
    } = {},
  ): void {
    const cellKind = opts.cellKind ?? 1;
    const nb = makeNotebook(notebookType);
    nb.cellCount = opts.cellCount ?? 10;
    const cellText = opts.cellText ?? '# heading';
    nb.cellAt = (i: number) => ({
      index: i,
      kind: cellKind,
      document: { uri: { toString: () => `cell://${i}` }, getText: () => cellText },
    });

    const selections = opts.selections ?? [{ start: 0, end: 1, isEmpty: false }];

    vscode.window.onDidChangeNotebookEditorSelection.fire({
      notebookEditor: { notebook: nb, selections },
      selections,
    } as any);
  }

  it('edits a single selected markup cell', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });

    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.cell.edit')).toBe(true);
  });

  it('skips code cells', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', { cellKind: 2 });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.cell.edit')).toBe(false);
  });

  it('skips non-myst notebooks', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('jupyter-notebook');
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.cell.edit')).toBe(false);
  });

  it('skips empty selection', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 0, isEmpty: true }] });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.cell.edit')).toBe(false);
  });

  it('skips disjoint multi-select', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', {
      selections: [
        { start: 0, end: 1, isEmpty: false },
        { start: 1, end: 2, isEmpty: false },
        { start: 2, end: 3, isEmpty: false },
      ],
    });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.cell.edit')).toBe(false);
  });

  it('skips a contiguous multi-cell selection', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 3, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.cell.edit')).toBe(false);
  });

  it('ignores re-entrant selection events fired by its own edit/quitEdit commands', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);

    // User selects a markup cell → handler starts and awaits quitEditAllCells.
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    // VS Code's notebook.cell.edit / quitEdit fire the selection event again
    // (unconditionally, even when the selection is unchanged). This echo must
    // not re-enter the handler, or it loops edit→quitEdit→edit forever.
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });

    await vi.advanceTimersByTimeAsync(60);
    const editCalls = callArgs.filter((c) => c.command === 'notebook.cell.edit');
    expect(editCalls.length).toBe(1);
  });

  it('auto-previews all editing cells when the selection changes', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.quitEditAllCells')).toBe(true);
  });

  it('does not auto-preview for a contiguous multi-cell selection', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 3, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.quitEditAllCells')).toBe(false);
  });

  it('does not auto-preview for a disjoint multi-cell selection', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', {
      selections: [
        { start: 0, end: 1, isEmpty: false },
        { start: 2, end: 3, isEmpty: false },
      ],
    });
    await vi.advanceTimersByTimeAsync(60);
    expect(callArgs.some((c) => c.command === 'notebook.quitEditAllCells')).toBe(false);
  });

  it('does not re-enter edit mode when the same cell is re-selected (Escape quit)', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);

    // First selection enters edit mode.
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    // Escape quits edit: VS Code fires the selection event again for the same
    // cell. This must NOT re-enter edit mode.
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    const editCalls = callArgs.filter((c) => c.command === 'notebook.cell.edit');
    expect(editCalls.length).toBe(1);
  });

  it('re-enters edit mode after Escape when a non-adjacent cell is clicked', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);

    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    // Escape quits cell 0 (same selection, no re-edit).
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    // Clicking a non-adjacent cell should enter edit mode again.
    fireSelection('myst-notebook', { selections: [{ start: 3, end: 4, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    const editCalls = callArgs.filter((c) => c.command === 'notebook.cell.edit');
    expect(editCalls.length).toBe(2);
  });

  it('does not enter edit mode for adjacent arrow-key moves after Escape', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);

    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    // Escape quits cell 0.
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    // Arrow keys move the selection one cell at a time: no edit.
    fireSelection('myst-notebook', { selections: [{ start: 1, end: 2, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);
    fireSelection('myst-notebook', { selections: [{ start: 2, end: 3, isEmpty: false }] });
    await vi.advanceTimersByTimeAsync(60);

    const editCalls = callArgs.filter((c) => c.command === 'notebook.cell.edit');
    expect(editCalls.length).toBe(1);
  });

  it('selects a dropdown cell without entering edit mode and publishes the context key', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);
    fireSelection('myst-notebook', {
      selections: [{ start: 0, end: 1, isEmpty: false }],
      cellText: ':::{dropdown} ▶ Proof\n\nbody\n:::',
    });
    await vi.advanceTimersByTimeAsync(60);

    const editCalls = callArgs.filter((c) => c.command === 'notebook.cell.edit');
    expect(editCalls.length).toBe(0);

    const contextCalls = callArgs.filter(
      (c) => c.command === 'setContext' && c.args[0] === 'mystNotebookDropdownCellFocused',
    );
    expect(contextCalls.some((c) => c.args[1] === true)).toBe(true);
  });

  it('does not re-enter edit mode after a cell is deleted (cell count decreases)', async () => {
    registerSingleClickEdit({ subscriptions: [] } as any);

    // A normal single-click on a markup cell enters edit mode.
    fireSelection('myst-notebook', { selections: [{ start: 0, end: 1, isEmpty: false }], cellCount: 10 });
    await vi.advanceTimersByTimeAsync(60);

    // Deleting a cell is a structural edit that resets VS Code's internal
    // focused-cell pointer to cell 0. The selection change it emits (now at a
    // different index, with one fewer cell) must NOT call notebook.cell.edit,
    // otherwise the selection yanks back to the first cell.
    fireSelection('myst-notebook', { selections: [{ start: 2, end: 3, isEmpty: false }], cellCount: 9 });
    await vi.advanceTimersByTimeAsync(60);

    const editCalls = callArgs.filter((c) => c.command === 'notebook.cell.edit');
    expect(editCalls.length).toBe(1);
  });
});
