const test = require('node:test')
const assert = require('node:assert/strict')
const { declarations, completionContext } = require('../variables')
test('선택자, 미디어 조건 및 중복 선언', () => {
  const rows = declarations(':root { --primary: blue }\n@media (width < 600px) { .btn { --primary: green } }')
  assert.equal(rows.length, 2)
  assert.equal(rows[0].column, 8)
  assert.equal(rows[1].scope, '@media (width < 600px) / .btn')
  assert.equal(rows[1].value, 'green')
})
test('선언과 참조 구분', () => {
  assert.equal(completionContext('  --'), undefined)
  assert.equal(completionContext('color: --').inside, false)
  assert.equal(completionContext('color: var(--').inside, true)
})

test('폴더별 제외 규칙 변경과 삭제, 열린 합본 및 dist 검색', async () => {
  const uri = path => ({ path, toString: () => path })
  const folders = ['/a', '/b'].map(path => ({ uri: uri(path) }))
  const paths = ['src/base.css', 'merged/all.css', 'src/merged/all.css', 'dist/all.css', 'a.bundle.css', 'source.bundle.css']
  const files = folders.flatMap(f => paths.map(p => uri(f.uri.path + '/' + p)))
  const css = ':root { --x: red }'
  let config = '/dist/\r\n/merged/\r\n*.bundle.css\r\n!source.bundle.css'
  let reload, provider
  const noop = () => {}
  const workspace = {
    workspaceFolders: folders,
    getWorkspaceFolder: u => folders.find(f => u.path.startsWith(f.uri.path + '/')),
    asRelativePath: u => u.path.slice(3).replaceAll('/', '\\'),
    async findFiles(include, exclude) {
      assert.doesNotMatch(exclude, /dist/)
      return files
    },
    fs: { async readFile(u) {
      if (u.path.endsWith('.css')) return Buffer.from(css)
      if (u.path.startsWith('/a/') && config != null) return Buffer.from(config)
      throw Object.assign(new Error(), { code: 'FileNotFound' })
    } },
    createFileSystemWatcher: pattern => ({
      onDidCreate: noop, onDidDelete: noop,
      onDidChange(fn) { if (pattern.endsWith('ignore')) reload = fn }
    }),
    onDidSaveTextDocument: noop, onDidChangeWorkspaceFolders: noop,
    textDocuments: files.slice(1, 4).map(uri => ({
      uri, languageId: 'css', isDirty: true, version: 1, getText: () => css
    }))
  }
  require('../variables').register({
    workspace, Uri: { joinPath: (root, name) => uri(root.path + '/' + name) },
    languages: {
      registerCompletionItemProvider: noop, registerHoverProvider: noop,
      registerDefinitionProvider(_, p) { provider = p }
    },
    Range: class {}, Location: class { constructor(u) { this.path = u.path } }
  }, { subscriptions: [] })
  async function definitions(u) {
    const doc = workspace.textDocuments.find(d => d.uri === u) || { uri: u }
    doc.getWordRangeAtPosition = () => ({})
    doc.getText = range => range ? '--x' : css
    return (await provider.provideDefinition(doc, {})).map(d => d.path).sort()
  }
  assert.deepEqual(await definitions(files[1]), ['/a/source.bundle.css', '/a/src/base.css', '/a/src/merged/all.css'])
  assert.equal((await definitions(files[6])).length, 6)
  config = '/dist/\nmerged/'
  reload(uri('/a/.nixformatterignore'))
  assert.equal((await definitions(files[3])).length, 3)
  files.push(uri('/a/src/dist/all.css'))
  config = '/dist/'
  reload(uri('/a/.nixformatterignore'))
  const filtered = await definitions(files[3])
  assert.ok(!filtered.includes('/a/dist/all.css'))
  assert.ok(filtered.includes('/a/src/dist/all.css'))
  config = null
  reload(uri('/a/.nixformatterignore'))
  assert.ok((await definitions(files[0])).includes('/a/dist/all.css'))
})
