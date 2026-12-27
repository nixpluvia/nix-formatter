var css = require("postcss");
var selector = require("postcss-selector-parser");
var defaults = "position inset top right bottom left z-index display flex grid align justify place gap float clear overflow box-sizing width min-width max-width height min-height max-height margin padding background border color font line-height letter-spacing text white-space opacity visibility pointer-events cursor transform transition animation".split(" ");
function sort(block, order) {
  const keys = [...order, ...defaults];
  const rank = (node) => {
    const name = node.prop.replace(/^-(webkit|moz|ms|o)-/, "").toLowerCase();
    const index = keys.findIndex((k) => name === k || name.startsWith(k + "-"));
    return index < 0 ? keys.length : index;
  };
  const list = block.nodes || [];
  for (let i = 0; i < list.length; ) {
    const start = i;
    while (list[i]?.type === "decl" && list[i].prop !== "all") i++;
    const run = list.slice(start, i);
    const spaces = run.map((n) => n.raws.before);
    if (run.length > 1) {
      run.sort((a, b) => rank(a) - rank(b));
      run.forEach((n, j) => {
        n.raws.before = spaces[j];
      });
      list.splice(start, run.length, ...run);
    }
    i++;
  }
}
function interaction(rule) {
  const tree = selector().astSync(rule.selector);
  let state = false;
  tree.walk((n) => {
    if (n.type === "pseudo" && /^:(hover|focus|focus-visible|focus-within|active|checked|disabled|enabled|target)$/i.test(n.value) || n.type === "class" && /^(is-|has-|active$)/.test(n.value) || n.type === "attribute" && /^(aria-(expanded|selected|pressed|checked|disabled|hidden)|data-state)$/.test(n.attribute)) state = true;
  });
  return state;
}
function group(block, nl) {
  const nodes = block.nodes;
  const stack = [];
  const ranges = [];
  let category = -1;
  function finishCategory(i) {
    if (category >= 0) ranges.push([category, i, false]);
    category = -1;
  }
  nodes.forEach((node, i) => {
    if (node.type !== "comment") return;
    if (/^=*\s*@분류그룹\s*[:：]/.test(node.text)) {
      finishCategory(i);
      if (!stack.length) category = i;
    }
    if (/^#region\b/i.test(node.text)) {
      category = -1;
      stack.push(i);
    }
    if (!/^#endregion\b/i.test(node.text)) return;
    const start = stack.pop();
    if (start == null) throw Error("#region이 없습니다.");
    ranges.push([start, i, true]);
  });
  if (stack.length) throw Error("#endregion이 없습니다.");
  finishCategory(nodes.length);
  ranges.reverse().forEach(([start, i, explicit]) => {
    const node = explicit ? nodes[i] : nodes[start];
    const section = nodes.slice(start + 1, i);
    const buckets = [[], [], []];
    let comments = [];
    for (const n of section) {
      if (n.type === "comment") {
        if (/^#region\b|@분류그룹/i.test(n.text)) return;
        if (!/^-+\s*@(interaction|media)\s*-+$/i.test(n.text)) comments.push(n);
        continue;
      }
      const index = n.type === "rule" ? Number(interaction(n)) : n.type === "atrule" && n.name.toLowerCase() === "media" ? 2 : -1;
      if (index < 0) return;
      buckets[index].push(...comments, n);
      comments = [];
    }
    const result = [];
    const line = nl + (node.raws.before || "").split("\n").pop();
    buckets.forEach((bucket, index) => {
      if (!bucket.length) return;
      if (index) {
        const text = index === 1 ? "-----------------------@interaction----------------------" : "-----------------------@media----------------------------";
        const marker = css.comment({ text, raws: { left: "", right: "", before: (result.length ? nl : "") + line } });
        marker.parent = block;
        result.push(marker);
      }
      result.push(...bucket);
    });
    for (const n of section) n.raws.before = line;
    if (explicit) node.raws.before = line;
    nodes.splice(start + 1, section.length, ...result, ...comments);
  });
}
function transform2(input, mode, { indent = "  ", order = [] } = {}) {
  const root = css.parse(input);
  const nl = input.includes("\r\n") ? "\r\n" : "\n";
  const blocks = [root];
  root.walk((n) => {
    if (n.nodes) blocks.push(n);
  });
  if (mode === "sort") blocks.forEach((b) => sort(b, order));
  else if (mode === "group") blocks.forEach((b) => group(b, nl));
  else {
    let format2 = function(b, depth) {
      const top = b === root;
      const compact = flat(b) && (mode === "toggle" ? !expand : !b.nodes.some((n) => /\n/.test(n.raws.before)));
      if (!top && !b.raws.between?.trim()) b.raws.between = " ";
      if (!top && b.nodes.some((n) => n.type === "decl")) b.raws.semicolon = true;
      b.nodes.forEach((n, i) => {
        const blank = /\n\s*\n/.test(n.raws.before) ? nl : "";
        n.raws.before = compact ? i ? " " : "" : top && !i ? "" : blank + nl + indent.repeat(depth);
        if (n.type === "decl" && !n.prop.startsWith("--") && /^\s*:\s*$/.test(n.raws.between)) n.raws.between = ": ";
        if (n.nodes) format2(n, depth + 1);
      });
      b.raws.after = top ? nl : compact || !b.nodes.length ? "" : nl + indent.repeat(depth - 1);
    };
    var format = format2;
    const flat = (b) => b.type === "rule" && b.nodes.every((n) => !n.nodes && n.type !== "atrule");
    const expand = !blocks.some((b) => flat(b) && b.nodes.some((n) => /\n/.test(n.raws.before)));
    format2(root, 0);
  }
  return (root.source.input.hasBOM ? "﻿" : "") + root.toString();
}
module.exports = { transform: transform2 };
