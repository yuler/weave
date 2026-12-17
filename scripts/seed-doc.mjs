// Markdown -> Yjs initial update, shaped exactly like @tiptap/y-tiptap writes it:
// block nodes as Y.XmlElement(nodeName) with PM attrs, text runs as a single
// Y.XmlText with delta [{ insert, attributes }] where attributes map
// markName -> markAttrs (see y-tiptap marksToAttributes/attributesToMarks).
//
// Supported constructs: headings, paragraphs (soft-wrap merge, two-space
// hard breaks), bullet / ordered lists (one nesting level), tables,
// fenced code blocks, hr.
// Inline: `code`, **bold** (may wrap code spans; both marks kept), bare http(s) URLs.
//
// Usage: node scripts/seed-doc.mjs <input.md> <output.hex>
// It also self-verifies: decodes the update and asserts the block model.
import * as Y from 'yjs'
import fs from 'node:fs'

const [inPath, outPath] = process.argv.slice(2)
if (!inPath || !outPath) {
  console.error('usage: node scripts/seed-doc.mjs <input.md> <output.hex>')
  process.exit(1)
}

// ---------- inline ----------

const URL_RE = /https?:\/\/[^\s<>"'`（）()[\]]+/
const URL_TRAIL = /[.,;:!?，。；：？！）」’”'")\]]+$/

function linkify(s) {
  // -> [{ insert, attributes }]
  const out = []
  let rest = s
  while (rest.length > 0) {
    const m = rest.match(URL_RE)
    if (!m || m.index === undefined) {
      out.push({ insert: rest })
      break
    }
    if (m.index > 0) out.push({ insert: rest.slice(0, m.index) })
    let url = m[0].replace(URL_TRAIL, '')
    out.push({ insert: url, attributes: { link: { href: url } } })
    rest = rest.slice(m.index + m[0].length)
    const stripped = m[0].slice(url.length)
    if (stripped) out.push({ insert: stripped })
  }
  return out.filter((r) => r.insert.length > 0)
}

function mergeAttrs(base, extra) {
  const out = { ...(base || {}), ...(extra || {}) }
  return Object.keys(out).length > 0 ? out : undefined
}

function parseInline(s) {
  // -> delta runs, merged. Bold may wrap code; both marks are kept.
  const runs = []
  const push = (insert, attributes) => {
    if (insert.length === 0) return
    const last = runs[runs.length - 1]
    const key = JSON.stringify(attributes ?? null)
    if (last && JSON.stringify(last.attributes ?? null) === key) {
      last.insert += insert
    } else if (attributes) {
      runs.push({ insert, attributes })
    } else {
      runs.push({ insert })
    }
  }
  const walk = (text, inherited) => {
    // **bold** first so it may wrap `code`
    const m = text.match(/\*\*([^*]+?)\*\*/)
    if (!m || m.index === undefined) {
      const parts = text.split(/(`[^`\n]+`)/g)
      for (const p of parts) {
        if (p.startsWith('`') && p.endsWith('`') && p.length >= 2) {
          push(p.slice(1, -1), mergeAttrs(inherited, { code: {} }))
        } else {
          for (const r of linkify(p)) push(r.insert, mergeAttrs(inherited, r.attributes))
        }
      }
      return
    }
    if (m.index > 0) walk(text.slice(0, m.index), inherited)
    walk(m[1], mergeAttrs(inherited, { bold: {} }))
    walk(text.slice(m.index + m[0].length), inherited)
  }
  walk(s, undefined)
  return runs
}

// ---------- blocks ----------

function splitTableRow(line) {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|')) s = s.slice(0, -1)
  return s.split('|').map((c) => c.trim())
}

function parseBlocks(lines) {
  // -> [{ type, ... }] model, also used for verification
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const fence = line.match(/^```(\w*)\s*$/)
    if (fence) {
      const buf = []
      i++
      while (i < lines.length && !lines[i].match(/^```\s*$/)) buf.push(lines[i++])
      i++ // closing fence
      blocks.push({ type: 'codeBlock', language: fence[1] || null, text: buf.join('\n') })
      continue
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/)
    if (h) {
      blocks.push({ type: 'heading', level: h[1].length, runs: parseInline(h[2]) })
      i++
      continue
    }
    if (/^---+\s*$/.test(line.trim())) {
      blocks.push({ type: 'horizontalRule' })
      i++
      continue
    }
    if (/^\|.*\|\s*$/.test(line)) {
      const rows = []
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++])
      if (rows.length >= 2) {
        blocks.push({
          type: 'table',
          header: splitTableRow(rows[0]),
          rows: rows.slice(2).map(splitTableRow),
        })
        continue
      }
      // fall through: lone |line| as paragraph
    }
    const lm = line.match(/^( *)(-|\d+[.)])\s+(.*)$/)
    if (lm) {
      const items = []
      while (i < lines.length) {
        const m2 = lines[i].match(/^( *)(-|\d+[.)])\s+(.*)$/)
        if (!m2) break
        items.push({ indent: m2[1].length, ordered: /^\d/.test(m2[2]), text: m2[3] })
        i++
      }
      blocks.push({ type: 'list', items })
      continue
    }
    if (line.trim() === '') {
      i++
      continue
    }
    const parts = []
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])) {
      const raw = lines[i++]
      // Two trailing spaces are a markdown hard break, not a soft wrap.
      parts.push({ text: raw.replace(/[ \t]+$/, ''), hard: / {2}$/.test(raw) })
    }
    blocks.push({ type: 'paragraph', parts })
  }
  return blocks
}

function isBlockStart(line) {
  return (
    /^```/.test(line) ||
    /^#{1,6}\s/.test(line) ||
    /^---+\s*$/.test(line.trim()) ||
    /^\|.*\|\s*$/.test(line) ||
    /^ *(-|\d+[.)])\s+/.test(line)
  )
}

// ---------- Yjs build ----------

function yEl(name, attrs, children) {
  const e = new Y.XmlElement(name)
  if (attrs) {
    for (const k of Object.keys(attrs)) {
      if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k])
    }
  }
  if (children && children.length > 0) e.insert(0, children)
  return e
}

function yText(runs) {
  const t = new Y.XmlText()
  if (runs.length > 0) t.applyDelta(runs)
  return t
}

function buildList(items) {
  // one nesting level: indent>0 nests under previous top-level item
  const ordered = items[0].ordered
  const list = yEl(ordered ? 'orderedList' : 'bulletList')
  const kids = []
  let current = null
  let pending = []
  const flush = () => {
    if (pending.length > 0 && current) {
      current.insert(current.length, [buildList(pending)])
      pending = []
    }
  }
  for (const it of items) {
    if (it.indent === 0 && it.ordered === ordered) {
      flush()
      current = yEl('listItem', null, [yEl('paragraph', null, [yText(parseInline(it.text))])])
      kids.push(current)
    } else if (current) {
      pending.push({ indent: 0, ordered: it.ordered, text: it.text })
    } else {
      current = yEl('listItem', null, [yEl('paragraph', null, [yText(parseInline(it.text))])])
      kids.push(current)
    }
  }
  flush()
  // split pending by marker type is overkill here; buildList recurses per flush group
  list.insert(0, kids)
  return list
}

function buildBlocks(model) {
  return model.map((b) => {
    switch (b.type) {
      case 'heading':
        return yEl('heading', { level: b.level }, [yText(b.runs)])
      case 'paragraph': {
        const children = []
        b.parts.forEach((part, idx) => {
          children.push(yText(parseInline(part.text)))
          if (part.hard && idx < b.parts.length - 1) children.push(yEl('hardBreak'))
        })
        return yEl('paragraph', null, children)
      }
      case 'horizontalRule':
        return yEl('horizontalRule')
      case 'codeBlock':
        return yEl('codeBlock', b.language ? { language: b.language } : null, [yText([{ insert: b.text }])])
      case 'table': {
        const t = yEl('table')
        const mkRow = (cells, cellName) =>
          yEl(
            'tableRow',
            null,
            cells.map((c) => yEl(cellName, null, [yEl('paragraph', null, [yText(parseInline(c))])])),
          )
        const rows = [mkRow(b.header, 'tableHeader'), ...b.rows.map((r) => mkRow(r, 'tableCell'))]
        t.insert(0, rows)
        return t
      }
      case 'list':
        return buildList(b.items)
      default:
        throw new Error('unknown block ' + b.type)
    }
  })
}

// ---------- run ----------

const raw = fs.readFileSync(inPath, 'utf8')
const model = parseBlocks(raw.replace(/\r\n/g, '\n').split('\n'))

const ydoc = new Y.Doc()
ydoc.clientID = 1
ydoc.getXmlFragment('default').insert(0, buildBlocks(model))
const update = Y.encodeStateAsUpdate(ydoc)
fs.writeFileSync(outPath, Buffer.from(update).toString('hex').toUpperCase())

// ---------- verify: decode fresh, compare model ----------
const y2 = new Y.Doc()
Y.applyUpdate(y2, update)
const frag = y2.getXmlFragment('default')

function textOf(el) {
  let s = ''
  el.forEach((c) => {
    if (c instanceof Y.XmlText) s += plainRuns(c.toDelta())
  })
  return s
}
function runsOf(el) {
  for (let k = 0; k < el.length; k++) {
    const c = el.get(k)
    if (c instanceof Y.XmlText) return c.toDelta()
  }
  return []
}
function plainRuns(runs) {
  return runs.map((r) => r.insert).join('')
}

const problems = []
const tops = []
frag.forEach((el) => tops.push(el))
if (tops.length !== model.filter((b) => b.type !== '_skip').length) {
  problems.push(`top-level count: yjs=${tops.length} model=${model.length}`)
}
const summary = { heading: 0, paragraph: 0, bulletList: 0, orderedList: 0, table: 0, codeBlock: 0, horizontalRule: 0 }
let mi = 0
tops.forEach((el, idx) => {
  const want = model[mi++]
  const name = el.nodeName
  summary[name] = (summary[name] || 0) + 1
  const wantName =
    want.type === 'list' ? (want.items[0].ordered ? 'orderedList' : 'bulletList') : want.type
  if (name !== wantName) {
    problems.push(`block ${idx}: yjs=${name} want=${wantName}`)
    return
  }
  if (name === 'heading') {
    if (el.getAttribute('level') !== want.level) problems.push(`heading ${idx}: level`)
    if (plainRuns(runsOf(el)) !== plainRuns(want.runs)) problems.push(`heading ${idx}: text`)
  } else if (name === 'paragraph') {
    const plain = want.parts.map((part) => plainRuns(parseInline(part.text))).join('')
    if (textOf(el) !== plain) problems.push(`paragraph ${idx}: text`)
    let breaks = 0
    el.forEach((child) => {
      if (child instanceof Y.XmlElement && child.nodeName === 'hardBreak') breaks++
    })
    const wantBreaks = want.parts.filter((part, idx) => part.hard && idx < want.parts.length - 1).length
    if (breaks !== wantBreaks) problems.push(`paragraph ${idx}: hard breaks ${breaks} want ${wantBreaks}`)
  } else if (name === 'codeBlock') {
    if ((el.getAttribute('language') ?? null) !== want.language) problems.push(`codeBlock ${idx}: lang`)
    if (textOf(el) !== want.text) problems.push(`codeBlock ${idx}: text`)
  } else if (name === 'table') {
    const yrows = []
    el.forEach((r) => yrows.push(r))
    if (yrows.length !== want.rows.length + 1) problems.push(`table ${idx}: rows ${yrows.length}`)
  }
})

const result = {
  blocks: model.length,
  updateBytes: update.length,
  summary,
  problems,
}
console.log(JSON.stringify(result, null, 2))
if (problems.length > 0) process.exit(1)
