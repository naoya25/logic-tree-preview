(function () {
  const vscode = acquireVsCodeApi();

  const root = document.getElementById("root");
  const copyBtn = document.getElementById("copy");

  /** @type {{ lightModeTheme: string, darkModeTheme: string }} */
  let mermaidThemeConfig = {
    lightModeTheme: "default",
    darkModeTheme: "dark",
  };

  /** Same rule as Markdown Preview Mermaid Support (`loadMermaidConfig`). */
  function resolveMermaidTheme() {
    const body = document.body;
    const isDark =
      body.classList.contains("vscode-dark") ||
      body.classList.contains("vscode-high-contrast");
    return isDark
      ? mermaidThemeConfig.darkModeTheme
      : mermaidThemeConfig.lightModeTheme;
  }

  /** @param {string[]} diagrams */
  function render(diagrams, mermaidCfg) {
    if (!root) return;
    if (
      mermaidCfg &&
      typeof mermaidCfg.lightModeTheme === "string" &&
      typeof mermaidCfg.darkModeTheme === "string"
    ) {
      mermaidThemeConfig = mermaidCfg;
    }

    root.innerHTML = "";
    const list =
      diagrams && diagrams.length > 0
        ? diagrams
        : [
            'flowchart LR\n  empty["（ダイアグラムがありません）"]',
          ];

    list.forEach((code) => {
      const el = document.createElement("div");
      el.className = "mermaid";
      el.textContent = code.trimEnd();
      root.appendChild(el);
    });

    if (typeof mermaid === "undefined") {
      root.insertAdjacentHTML(
        "beforeend",
        "<p class='err'>Mermaid が読み込まれていません</p>",
      );
      return;
    }

    mermaid.initialize({
      startOnLoad: false,
      theme: resolveMermaidTheme(),
    });

    mermaid
      .run({ nodes: root.querySelectorAll("div.mermaid") })
      .catch((e) => {
        root.insertAdjacentHTML(
          "beforeend",
          "<p class='err'>描画エラー: " + String(e) + "</p>",
        );
      });
  }

  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (msg && msg.type === "update") {
      render(msg.diagrams, msg.mermaid);
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      vscode.postMessage({ type: "copy" });
    });
  }
})();
