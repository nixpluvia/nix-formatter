var vscode = require("vscode");
var { transform } = require("./formatter");
exports.activate = (context) => {
  require("./variables").register(vscode, context);
  const { modes, insert } = require("./comments");
  for (const mode of modes) {
    context.subscriptions.push(vscode.commands.registerCommand("nixFormatter." + mode, () => insert(vscode, mode)));
  }
  context.subscriptions.push(vscode.commands.registerCommand("nixFormatter.shortcuts", () => vscode.commands.executeCommand("workbench.action.openGlobalKeybindings", "@ext:" + context.extension.id)));
  const apply = (doc, mode, options) => {
    try {
      const input = doc.getText();
      const output = transform(input, mode, {
        indent: options.insertSpaces ? " ".repeat(Number(options.tabSize) || 2) : "	",
        order: vscode.workspace.getConfiguration("nixFormatter", doc.uri).get("propertyOrder", [])
      });
      if (input === output) return [];
      return [vscode.TextEdit.replace(new vscode.Range(doc.positionAt(0), doc.positionAt(input.length)), output)];
    } catch (error) {
      vscode.window.showErrorMessage("nix-formatter — " + error.message);
      return [];
    }
  };
  context.subscriptions.push(vscode.languages.registerDocumentFormattingEditProvider("css", {
    provideDocumentFormattingEdits: (doc, options) => apply(doc, "format", options)
  }));
  for (const mode of ["sort", "toggle", "group"]) {
    context.subscriptions.push(vscode.commands.registerTextEditorCommand("nixFormatter." + mode, (editor, edit) => {
      if (editor.document.languageId !== "css") return;
      for (const change of apply(editor.document, mode, editor.options)) edit.replace(change.range, change.newText);
    }));
  }
};

