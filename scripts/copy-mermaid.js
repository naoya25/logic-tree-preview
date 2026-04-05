const fs = require("fs");
const path = require("path");

const src = path.join(
  __dirname,
  "..",
  "node_modules",
  "mermaid",
  "dist",
  "mermaid.min.js",
);
const dest = path.join(__dirname, "..", "media", "mermaid.min.js");

if (!fs.existsSync(src)) {
  console.error("copy-mermaid: missing", src, "(run npm install)");
  process.exit(1);
}
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.copyFileSync(src, dest);
console.log("copy-mermaid:", dest);
