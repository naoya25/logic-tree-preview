(function () {
  const vscode = acquireVsCodeApi();

  const root = document.getElementById("root");
  const copyBtn = document.getElementById("copy");

  /** @param {string[]} diagrams */
  function render(diagrams) {
    if (!root) return;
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
      render(msg.diagrams);
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      vscode.postMessage({ type: "copy" });
    });
  }
})();
