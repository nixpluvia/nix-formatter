var modes = ["template", "wrap", "start", "end", "category", "interaction", "media"];
function render(mode, path, body = "", indent = "", nl = "\n") {
  const name = path.split(">").pop().trim();
  const bar = "=".repeat(59);
  const header = ["/*" + bar, "	@분류그룹 : " + path, bar + "*/"];
  const start = "/* #region " + name + " */";
  const end = "/* #endregion " + name + " */";
  const interaction = "/*-----------------------@interaction----------------------*/";
  const media = "/*-----------------------@media----------------------------*/";
  const rows = {
    template: [...header, start, "", interaction, "", media, "", end],
    wrap: [start, body, end],
    start: [start],
    end: [end],
    category: header,
    interaction: [interaction],
    media: [media]
  };
  return rows[mode].map((row, i) => mode === "wrap" && i === 1 ? row : row && indent + row).join(nl);
}
async function insert(v, mode) {
  const editor = v.window.activeTextEditor;
  if (!editor || editor.document.languageId !== "css") return;
  const { document: doc, selection: s } = editor;
  const version = doc.version;
  const wrap = mode === "wrap";
  if (wrap && s.isEmpty) return v.window.showInformationMessage("감쌀 CSS 코드를 선택하세요.");
  const first = doc.lineAt(s.start.line);
  const last = doc.lineAt(wrap && !s.end.character ? s.end.line - 1 : s.end.line);
  const indent = first.text.match(/^\s*/)[0];
  const nl = doc.eol === v.EndOfLine.CRLF ? "\r\n" : "\n";
  const range = wrap ? new v.Range(first.range.start, last.range.end) : first.isEmptyOrWhitespace ? first.range : new v.Range(first.range.start, first.range.start);
  let path = "";
  if (!["media", "interaction"].includes(mode)) {
    const category = ["template", "category"].includes(mode);
    const before = doc.getText(new v.Range(new v.Position(0, 0), first.range.start));
    const open = [];
    for (const m of before.matchAll(/\/\*\s*#(end)?region\b(.*?)\*\//gi)) {
      if (m[1]) open.pop();
      else open.push(m[2].trim());
    }
    path = await v.window.showInputBox({
      prompt: category ? "분류 경로를 입력하세요" : "지역 이름을 입력하세요",
      placeHolder: category ? "layout > footer > 관련 사이트" : "관련 사이트",
      value: mode === "end" ? open.at(-1) || "" : "",
      validateInput: (x) => !x.split(">").pop().trim() || /\*\/|[\r\n]/.test(x) ? "올바른 이름을 입력하세요." : void 0
    });
    if (!path) return;
  }
  if (editor !== v.window.activeTextEditor || version !== doc.version) return;
  const suffix = !wrap && !first.isEmptyOrWhitespace ? nl : "";
  const text = render(mode, path.trim(), wrap ? doc.getText(range) : "", indent, nl);
  if (await editor.edit((edit) => edit.replace(range, text + suffix)) && mode === "template") {
    const pos = new v.Position(first.lineNumber + 4, 0);
    editor.selection = new v.Selection(pos, pos);
  }
}
module.exports = { modes, render, insert };
