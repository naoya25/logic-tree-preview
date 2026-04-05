# Logic Tree Preview

`<!-- logic-tree:visualize:start -->` と `<!-- logic-tree:visualize:end -->` で囲んだ Markdown 箇条書き（`- ` で始まる行）を **Mermaid** の `flowchart LR` としてサイドパネルに表示します。行末の `[タグ]` はノードのクラス分けに使われ、色分けされます。

## 使い方

1. `.md` を開く。
2. コマンドパレットから **Logic Tree: Open Mermaid Preview** を実行する（またはエディタ右上のメニューから）。
3. マーカー内の箇条書きを編集すると、約 300ms 後にプレビューが更新されます。
4. **Copy Mermaid (Markdown)** で、Markdown 用の `mermaid` コードフェンス付きソースをクリップボードにコピーします。

## マーカー例

```markdown
<!-- logic-tree:visualize:start -->
- ルート
  - 子A [事実]
  - 子B [解釈]
<!-- logic-tree:visualize:end -->
```

## 開発・パッケージ

```bash
cd extensions/logic-tree-preview
npm install
```

VSIX を作る場合（`@vscode/vsce` が必要）:

```bash
npx @vscode/vsce package --no-dependencies --allow-missing-repository
```

`package.json` に `repository` を入れていない場合は `--allow-missing-repository` が必要です。生成された `logic-tree-preview-0.1.0.vsix` を Cursor / VS Code の **Install from VSIX…** から入れられます。

## 共通ロジック

変換本体は拡張内の `lib/bulletsToMermaid.js` です。Life リポジトリ直下の `scripts/list-to-mermaid.js` が同じモジュールを `require` して CLI 出力します（拡張を単体で配布する場合は `lib` を正とする）。
