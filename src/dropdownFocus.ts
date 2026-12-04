import * as vscode from 'vscode';
import { containsDropdownDirective } from './core/dropdown';
import { cellHash } from './core/cellHash';

/**
 * Renderer id of the markdown-it extender declared in package.json
 * (`contributes.notebookRenderer[].id`).
 */
const RENDERER_ID = 'myst-markdown-it';

/**
 * Arrow-key handling for `:::{dropdown}` cells.
 *
 * The preview iframe does not own keyboard focus after a click — the notebook
 * cell container does — so the renderer can never see ArrowLeft/ArrowRight.
 * Instead the extension binds those keys while a dropdown cell is selected
 * (`mystNotebookDropdownCellFocused` context key, maintained in cellFocus.ts)
 * and posts a renderer message that sets `details.open`.
 */
export function registerDropdownKeyboard(context: vscode.ExtensionContext): void {
  const messaging = vscode.notebooks.createRendererMessaging(RENDERER_ID);

  const apply = (open: boolean) => {
    const editor = vscode.window.activeNotebookEditor;
    if (!editor || editor.notebook.notebookType !== 'myst-notebook') return;

    const index = editor.selection.start;
    if (index < 0 || index >= editor.notebook.cellCount) return;

    const cell = editor.notebook.cellAt(index);
    if (cell.kind !== vscode.NotebookCellKind.Markup) return;
    if (!containsDropdownDirective(cell.document.getText())) return;

    const cellSource = cell.document.getText();
    messaging
      .postMessage({ type: 'myst-dropdown-set-open', cellHash: cellHash(cellSource), open }, editor)
      .then(undefined, () => {
        /* the editor may have closed between selection and send */
      });
  };

  context.subscriptions.push(
    vscode.commands.registerCommand('myst-notebook.dropdownCollapse', () => apply(false)),
    vscode.commands.registerCommand('myst-notebook.dropdownExpand', () => apply(true)),
  );
}
