const { preview } = require('./preview')
const postcss = require('postcss')

const ignore = require('ignore')
const ignoreFile = '.nixformatterignore'
const excluded = /\/(?:build|node_modules|coverage|\.git|\.vite|out)\/|\.min\.css$/i
const word = /--[\w\u0080-\uFFFF-]+/g

function declarations(text) {
  const result = []
  postcss.parse(text).walkDecls(/^--/, decl => {
    const scope = []
    for (let p = decl.parent; p; p = p.parent) {
      if (p.selector) scope.unshift(p.selector)
      else if (p.type === 'atrule') scope.unshift('@' + p.name + ' ' + p.params)
    }
    const { line, column } = decl.source.start
    result.push({ name: decl.prop, value: decl.value.trim(), scope: scope.join(' / '),
      line: line - 1, column: column - 1 })
  })
  return result
}

function completionContext(before) {
  const match = before.match(/--[\w\u0080-\uFFFF-]*$/)
  const prefix = match?.[0] || ''
  const left = before.slice(0, before.length - prefix.length)
  const inside = /\bvar\(\s*$/i.test(left)
  if (!inside && (!prefix || !/:[^;{}]*$/.test(left))) return
  return { prefix, inside }
}

function register(v, context) {
  const { workspace: ws, languages: langs } = v
  const files = new Map()
  const pending = new Map()
  let rules = new Map()
  let generation = 0
  function eligible(uri) {
    const folder = ws.getWorkspaceFolder(uri)
    if (!folder || !uri.path.endsWith('.css')) return false
    const path = ws.asRelativePath(uri, false).replace(/\\/g, '/')
    return !excluded.test('/' + path) && !rules.get(folder.uri.toString())?.ignores(path)
  }
  async function loadRules(folder) {
    const uri = v.Uri.joinPath(folder.uri, ignoreFile)
    try {
      const bytes = await ws.fs.readFile(uri)
      return ignore().add(Buffer.from(bytes).toString('utf8').replace(/^\uFEFF/, ''))
    } catch (error) {
      if (error.code !== 'FileNotFound') {
        v.window.showWarningMessage('nix-formatter — ' + uri.path + ': ' + error.message)
        return rules.get(folder.uri.toString())
      }
    }
  }
  const update = (uri, text) => {
    try {
      files.set(uri.toString(), declarations(text).map(d => ({ ...d, uri })))
    } catch {
      // 입력 중 구문이 완성되지 않으면 직전의 정상 색인을 유지합니다.
    }
  }
  function remove(uri) {
    files.delete(uri.toString())
    pending.delete(uri.toString())
  }
  async function read(uri) {
    if (!eligible(uri)) return
    const key = uri.toString()
    const ticket = Symbol()
    pending.set(key, ticket)
    try {
      const bytes = await ws.fs.readFile(uri)
      if (pending.get(key) === ticket) update(uri, Buffer.from(bytes).toString('utf8'))
    } catch {
      if (pending.get(key) === ticket) remove(uri)
    } finally {
      if (pending.get(key) === ticket) pending.delete(key)
    }
  }
  async function scan() {
    const id = ++generation
    const next = await Promise.all((ws.workspaceFolders || []).map(async folder =>
      [folder.uri.toString(), await loadRules(folder)]))
    if (id !== generation) return
    rules = new Map(next)
    files.clear()
    pending.clear()
    const paths = await ws.findFiles('**/*.css', '**/{build,node_modules,coverage,.git,.vite,out}/**')
    for (let i = 0; i < paths.length; i += 16) {
      if (id !== generation) return
      await Promise.all(paths.slice(i,i+16).map(read))
    }
  }
  let ready = scan()
  const watcher = ws.createFileSystemWatcher('**/*.css')
  const config = ws.createFileSystemWatcher('**/' + ignoreFile)
  function reload(uri) {
    if (ws.workspaceFolders?.some(f => v.Uri.joinPath(f.uri, ignoreFile).toString() === uri.toString())) {
      ready = scan()
    }
  }
  const edited = new WeakMap()
  async function index(doc) {
    let snapshot
    do {
      snapshot = ready
      await snapshot
    } while (snapshot !== ready)
    const group = new Map()
    const folder = ws.getWorkspaceFolder(doc.uri)?.uri.toString()
    const current = new Map(files)
    for (const open of ws.textDocuments) {
      if (open.languageId !== 'css' || (open !== doc && !open.isDirty)) continue
      if (folder ? !eligible(open.uri) : open !== doc) continue
      const key = open.uri.toString()
      let cache = edited.get(open)
      if (cache?.version !== open.version) {
        try {
          cache = { version: open.version, rows: declarations(open.getText()).map(d => ({ ...d, uri: open.uri })) }
          edited.set(open, cache)
        } catch { /* 유효한 이전 선언을 사용합니다. */ }
      }
      if (cache) current.set(key, cache.rows)
    }
    for (const rows of current.values()) {
      if (!rows.length || ws.getWorkspaceFolder(rows[0].uri)?.uri.toString() !== folder) continue
      for (const d of rows) {
        if (!group.has(d.name)) group.set(d.name, [])
        group.get(d.name).push(d)
      }
    }
    return group
  }
  function describe(rows, group) {
    const md = new v.MarkdownString(preview(rows, group, uri => ws.asRelativePath(uri)))
    md.supportHtml = true
    return md
  }
  async function lookup(doc, pos) {
    const range = doc.getWordRangeAtPosition(pos, word)
    if (!range) return
    const group = await index(doc)
    const rows = group.get(doc.getText(range))
    if (rows) return { range, rows, group }
  }
  context.subscriptions.push(config, config.onDidCreate(reload), config.onDidChange(reload),
    config.onDidDelete(reload), watcher, watcher.onDidCreate(read), watcher.onDidChange(read),
    watcher.onDidDelete(remove), ws.onDidSaveTextDocument(doc => {
      if (eligible(doc.uri)) update(doc.uri, doc.getText())
    }), ws.onDidChangeWorkspaceFolders(() => { ready = scan() }),
    langs.registerCompletionItemProvider('css', {
      async provideCompletionItems(doc, pos) {
        const line = doc.lineAt(pos.line).text
        const ctx = completionContext(line.slice(0, pos.character))
        if (!ctx) return
        const start = pos.translate(0, -ctx.prefix.length)
        const suffix = line.slice(pos.character).match(/^[\w\u0080-\uFFFF-]*/)[0]
        const end = pos.translate(0, suffix.length)
        const close = /^\s*[,)]/.test(line.slice(end.character)) ? '' : ')'
        const items = []
        const group = await index(doc)
        for (const [name, rows] of group) {
          const item = new v.CompletionItem(name, v.CompletionItemKind.Variable)
          item.range = new v.Range(start, end)
          item.insertText = ctx.inside ? name + close : 'var(' + name + ')'
          item.detail = [...new Set(rows.map(d => d.value))].join(' · ')
          item.documentation = describe(rows, group)
          items.push(item)
        }
        return items
      }
    }, '-', '('),
    langs.registerHoverProvider('css', {
      async provideHover(doc, pos) {
        const found = await lookup(doc, pos)
        if (found) return new v.Hover(describe(found.rows, found.group), found.range)
      }
    }),
    langs.registerDefinitionProvider('css', {
      async provideDefinition(doc, pos) {
        const found = await lookup(doc, pos)
        return found?.rows.map(d => new v.Location(d.uri,
          new v.Range(d.line, d.column, d.line, d.column + d.name.length)))
      }
    }))
}

module.exports = { register, declarations, completionContext }
