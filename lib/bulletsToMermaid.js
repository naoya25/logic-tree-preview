/**
 * Nested Markdown bullet list (- ...) to Mermaid flowchart LR.
 * Optional [tag] suffix on each line becomes a Mermaid class for styling.
 */

function escapeMermaidLabel(label) {
  return String(label)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, " ");
}

function hslToHexWithAlpha(h, s, l, a = 0.25) {
  s /= 100;
  l /= 100;

  const k = (n) => (n + h / 30) % 12;
  const a2 = s * Math.min(l, 1 - l);
  const f = (n) =>
    Math.round(
      255 * (l - a2 * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))),
    );

  const r = f(0);
  const g = f(8);
  const b = f(4);

  const alpha = Math.round(a * 255)
    .toString(16)
    .padStart(2, "0");

  return `#${[r, g, b]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("")}${alpha}`;
}

/**
 * @param {string} input
 * @param {{ idPrefix?: string }} [options]
 * @returns {{ diagram: string }}
 */
function bulletsToMermaid(input, options = {}) {
  const idPrefix = options.idPrefix || "";
  const lines = input.split("\n");

  const stack = [];
  const depthCount = {};
  const nodes = new Map();
  const edges = [];

  const tagSet = new Set();
  const tagClassMap = {};
  const classStyles = {};

  for (const line of lines) {
    const match = line.match(/^(\s*)-\s+(.*)$/);
    if (!match) continue;

    const indent = match[1].length;
    let label = match[2].trim();

    let tag = null;
    const tagMatch = label.match(/\[(.*?)\]/);
    if (tagMatch) {
      tag = tagMatch[1];
      label = label.replace(/\[.*?\]/, "").trim();
      tagSet.add(tag);
    }

    while (stack.length && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }

    const depth = stack.length;

    if (!depthCount[depth]) depthCount[depth] = 0;
    const index = depthCount[depth]++;
    const id = `${idPrefix}${depth}_${index}`;

    nodes.set(id, { label, tag });

    if (stack.length > 0) {
      const parent = stack[stack.length - 1];
      edges.push(`${parent.id} --> ${id}`);
    }

    stack.push({ indent, id });
  }

  if (nodes.size === 0) {
    return {
      diagram:
        'flowchart LR\n  empty["（`- ` で始まる箇条書き行がありません）"]',
    };
  }

  const tags = Array.from(tagSet);
  tags.forEach((tag, i) => {
    const className = `tag_${i}`;
    tagClassMap[tag] = className;
    const hue =
      tags.length > 0 ? Math.floor((360 / tags.length) * i) : 0;
    const color = hslToHexWithAlpha(hue, 60, 50, 0.25);
    classStyles[className] = `fill:${color},stroke:#888,stroke-width:1px`;
  });

  let mermaid = "flowchart LR\n";

  for (const [id, { label, tag }] of nodes.entries()) {
    const safe = escapeMermaidLabel(label);
    if (tag && tagClassMap[tag]) {
      mermaid += `  ${id}["${safe}"]:::${tagClassMap[tag]}\n`;
    } else {
      mermaid += `  ${id}["${safe}"]\n`;
    }
  }

  for (const edge of edges) {
    mermaid += `  ${edge}\n`;
  }

  mermaid += "\n";
  for (const [className, style] of Object.entries(classStyles)) {
    mermaid += `  classDef ${className} ${style}\n`;
  }

  return { diagram: mermaid.trimEnd() + "\n" };
}

/**
 * @param {string} input
 * @param {{ idPrefix?: string }} [options]
 */
function bulletsToMermaidFenced(input, options) {
  const { diagram, error } = bulletsToMermaid(input, options);
  const body = error ? `flowchart LR\n  err["${escapeMermaidLabel(error)}"]\n` : diagram;
  return "```mermaid\n" + body.trimEnd() + "\n```\n";
}

module.exports = { bulletsToMermaid, bulletsToMermaidFenced, escapeMermaidLabel };
