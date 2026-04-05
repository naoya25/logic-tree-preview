const vscode = require("vscode");
const { bulletsToMermaid } = require("./lib/bulletsToMermaid.js");

const START_MARKER = /<!--\s*logic-tree:visualize:start\s*-->/;
const END_MARKER = /<!--\s*logic-tree:visualize:end\s*-->/;

/** @param {string} text */
function extractVisualizeBlocks(text) {
  const lines = text.split("\n");
  /** @type {string[]} */
  const blocks = [];
  let inBlock = false;
  /** @type {string[]} */
  let current = [];

  for (const line of lines) {
    if (START_MARKER.test(line)) {
      inBlock = true;
      current = [];
      continue;
    }
    if (END_MARKER.test(line)) {
      if (inBlock) {
        blocks.push(current.join("\n"));
      }
      inBlock = false;
      current = [];
      continue;
    }
    if (inBlock) {
      current.push(line);
    }
  }

  return blocks;
}

/** @param {string} text */
function buildDiagramsAndCopyText(text) {
  const blocks = extractVisualizeBlocks(text);
  /** @type {string[]} */
  const diagrams = [];
  /** @type {string[]} */
  const fencedParts = [];

  if (blocks.length === 0) {
    const hint =
      'flowchart LR\n  hint["<!-- logic-tree:visualize:start --> と end で箇条書きを囲んでください"]';
    diagrams.push(hint);
    fencedParts.push("```mermaid\n" + hint + "\n```");
    return { diagrams, copyMarkdown: fencedParts.join("\n\n") };
  }

  blocks.forEach((raw, i) => {
    const { diagram } = bulletsToMermaid(raw.trim(), {
      idPrefix: `b${i}_`,
    });
    diagrams.push(diagram);
    fencedParts.push("```mermaid\n" + diagram.trimEnd() + "\n```");
  });

  return { diagrams, copyMarkdown: fencedParts.join("\n\n") };
}

function getNonce() {
  let t = "";
  const c =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    t += c.charAt(Math.floor(Math.random() * c.length));
  }
  return t;
}

/** Align with Markdown Preview Mermaid Support defaults (bierner.markdown-mermaid). */
function getMarkdownMermaidThemes() {
  const mm = vscode.workspace.getConfiguration("markdown-mermaid");
  return {
    lightModeTheme: mm.get("lightModeTheme", "default"),
    darkModeTheme: mm.get("darkModeTheme", "dark"),
  };
}

/**
 * @param {vscode.Webview} webview
 * @param {vscode.ExtensionContext} context
 */
function getHtmlForWebview(webview, context) {
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.joinPath(context.extensionUri, "media", "preview.js"),
  );
  const mermaidUri = webview.asWebviewUri(
    vscode.Uri.joinPath(context.extensionUri, "media", "mermaid.min.js"),
  );
  const nonce = getNonce();
  const csp = [
    "default-src 'none'",
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`,
    "font-src data:",
    "worker-src blob:",
    `img-src ${webview.cspSource} data: https:`,
  ].join("; ");

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: var(--vscode-markdown-font-family, var(--vscode-font-family));
      font-size: var(--vscode-markdown-font-size, 14px);
      line-height: 1.6;
      color: var(--vscode-editor-foreground);
    }
    #toolbar {
      padding: 8px 26px 0;
      box-sizing: border-box;
    }
    button {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      padding: 6px 12px;
      cursor: pointer;
      border-radius: 2px;
      font-family: var(--vscode-font-family);
      font-size: 13px;
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    #root {
      overflow: auto;
      padding: 10px 26px 26px;
      box-sizing: border-box;
    }
    .err { color: var(--vscode-errorForeground); }
    .mermaid { margin: 16px 0; }
  </style>
</head>
<body>
  <div id="toolbar">
    <button type="button" id="copy">Copy Mermaid (Markdown)</button>
  </div>
  <div id="root" class="markdown-body"></div>
  <script src="${mermaidUri}"></script>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

/** @type {vscode.WebviewPanel | undefined} */
let panel = undefined;
/** @type {NodeJS.Timeout | undefined} */
let debounceTimer = undefined;
/** @type {string} */
let latestCopyMarkdown = "";

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.TextDocument} document
 */
function pushUpdate(context, document) {
  if (!panel) return;
  const { diagrams, copyMarkdown } = buildDiagramsAndCopyText(
    document.getText(),
  );
  latestCopyMarkdown = copyMarkdown;
  panel.webview.postMessage({
    type: "update",
    diagrams,
    mermaid: getMarkdownMermaidThemes(),
  });
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.TextDocument} document
 */
function scheduleUpdate(context, document) {
  if (!panel) return;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = undefined;
    pushUpdate(context, document);
  }, 300);
}

/**
 * @param {vscode.ExtensionContext} context
 */
function openPreview(context) {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== "markdown") {
    vscode.window.showWarningMessage(
      "Markdown ファイルを開いた状態で実行してください。",
    );
    return;
  }

  const column = vscode.ViewColumn.Beside;
  if (panel) {
    panel.reveal(column);
  } else {
    panel = vscode.window.createWebviewPanel(
      "logicTreePreview",
      "Logic Tree (Mermaid)",
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(context.extensionUri, "media"),
        ],
      },
    );

    panel.webview.html = getHtmlForWebview(panel.webview, context);

    panel.webview.onDidReceiveMessage(async (msg) => {
      if (msg.type === "copy") {
        await vscode.env.clipboard.writeText(latestCopyMarkdown);
        vscode.window.setStatusBarMessage("Mermaid をクリップボードにコピーしました", 2500);
      }
    });

    panel.onDidDispose(() => {
      panel = undefined;
    });
  }

  pushUpdate(context, editor.document);
}

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  const openCmd = vscode.commands.registerCommand(
    "logic-tree-preview.openPreview",
    () => openPreview(context),
  );
  context.subscriptions.push(openCmd);

  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      const ed = vscode.window.activeTextEditor;
      if (
        panel &&
        ed &&
        e.document === ed.document &&
        ed.document.languageId === "markdown"
      ) {
        scheduleUpdate(context, e.document);
      }
    }),
  );

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((ed) => {
      if (
        panel &&
        ed &&
        ed.document.languageId === "markdown"
      ) {
        pushUpdate(context, ed.document);
      }
    }),
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration("markdown-mermaid")) return;
      const ed = vscode.window.activeTextEditor;
      if (panel && ed && ed.document.languageId === "markdown") {
        pushUpdate(context, ed.document);
      }
    }),
  );

  context.subscriptions.push(
    vscode.window.onDidChangeActiveColorTheme(() => {
      const ed = vscode.window.activeTextEditor;
      if (panel && ed && ed.document.languageId === "markdown") {
        pushUpdate(context, ed.document);
      }
    }),
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
