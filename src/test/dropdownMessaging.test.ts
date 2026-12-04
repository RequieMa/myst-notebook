import * as assert from 'assert';
import * as vscode from 'vscode';
// Mirrors src/core/cellHash.ts (tsconfig.test.json roots at src/test, so the
// unit module cannot be imported here).
function cellHash(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n+$/, '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

suite('Dropdown renderer messaging', () => {
  test('host can toggle a dropdown cell through renderer messaging', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'no workspace folder');

    const uri = vscode.Uri.joinPath(folder!.uri, 'admonition-test.md');
    const doc = await vscode.workspace.openNotebookDocument(uri);
    const editor = await vscode.window.showNotebookDocument(doc);

    const dropdownCell = doc
      .getCells()
      .find((cell) => cell.document.getText().includes(':::{dropdown}'));
    assert.ok(dropdownCell, 'no dropdown cell in fixture');

    const messaging = vscode.notebooks.createRendererMessaging('myst-markdown-it');
    const ack = new Promise<unknown>((resolve) => {
      const sub = messaging.onDidReceiveMessage((e) => {
        if ((e.message as any)?.type === 'myst-dropdown-ack') {
          sub.dispose();
          resolve(e.message);
        }
      });
    });

    // Give the webview/renderer a moment to load.
    await new Promise((r) => setTimeout(r, 3000));

    const delivered = await messaging.postMessage(
      {
        type: 'myst-dropdown-set-open',
        cellHash: cellHash(dropdownCell!.document.getText()),
        open: true,
      },
      editor,
    );
    assert.strictEqual(delivered, true, 'message was not delivered to the renderer');

    const message = (await Promise.race([
      ack,
      new Promise((_, reject) => setTimeout(() => reject(new Error('no ack from renderer')), 8000)),
    ])) as any;
    assert.strictEqual(message.type, 'myst-dropdown-ack');
    assert.strictEqual(message.cellHash, cellHash(dropdownCell!.document.getText()));
  });
});
