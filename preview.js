const { colord, extend } = require('colord')
extend([require('colord/plugins/names')])

// 단일 값으로 확정되는 별칭만 따라가고 조건별 값이 다르면 추측하지 않습니다.
function resolveAlias(value, index) {
  const seen = new Set()
  while (true) {
    const name = /^var\(\s*(--[\w\u0080-\uFFFF-]+)\s*\)$/.exec(value)?.[1]
    if (!name || seen.has(name)) return value
    seen.add(name)
    const values = new Set(index.get(name)?.map(d => d.value))
    if (values.size !== 1) return value
    value = [...values][0]
  }
}

function swatch(value) {
  const color = colord(value)
  if (!color.isValid()) return ''
  const hex = color.toHex()
  return '<span style="background-color:' + hex + ';display:inline-block;border-radius:3px;">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span> '
}

// 동적 문자열은 코드 범위로 제한하여 Markdown 링크나 HTML로 해석되지 않게 합니다.
function code(text) {
  const ticks = '`'.repeat(1 + Math.max(0, ...Array.from(text.matchAll(/`+/g), m => m[0].length)))
  return ticks + ' ' + text.replace(/[\r\n]+/g, ' ') + ' ' + ticks
}

function preview(rows, index, pathOf) {
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row.value)) groups.set(row.value, [])
    groups.get(row.value).push(row)
  }
  const blocks = []
  for (const [raw, entries] of groups) {
    const value = resolveAlias(raw, index)
    const heading = '### ' + swatch(value) + code(value)
    const label = code(entries[0].name) + (raw === value ? '' : ' → ' + code(raw))
    const sources = entries.map(d => code(d.scope || 'CSS') + ' · ' + code(pathOf(d.uri) + ':' + (d.line + 1)))
    blocks.push(heading + '\n\n' + label + '  \n' + sources.join('  \n'))
  }
  return blocks.join('\n\n---\n\n')
}

module.exports = { preview, resolveAlias, swatch }
