import JSZip from 'jszip'

function parseSharedStrings(xml) {
  const strings = []
  const re = /<si>([\s\S]*?)<\/si>/g
  let m
  while ((m = re.exec(xml)) !== null) {
    strings.push(
      m[1].replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim()
    )
  }
  return strings
}

function colIndex(letters) {
  let n = 0
  for (let i = 0; i < letters.length; i++) n = n * 26 + letters.charCodeAt(i) - 64
  return n - 1
}

function parseSheet(xml, sharedStrings) {
  const rows = []
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/g
  const vRe = /<v>([\s\S]*?)<\/v>/
  const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g
  let rowM

  while ((rowM = rowRe.exec(xml)) !== null) {
    const cells = {}
    let cellM
    while ((cellM = cellRe.exec(rowM[1])) !== null) {
      const attrs = cellM[1], inner = cellM[2]
      const refM = attrs.match(/r="([A-Z]+)(\d+)"/)
      if (!refM) continue
      const col = colIndex(refM[1])
      const isStr = /t="s"/.test(attrs)
      const isInline = /t="inlineStr"/.test(attrs)
      let val = ''
      if (isInline) {
        let tm
        const texts = []
        tRe.lastIndex = 0
        while ((tm = tRe.exec(inner)) !== null) texts.push(tm[1])
        val = texts.join('')
      } else {
        const vm = vRe.exec(inner)
        if (vm) val = isStr ? (sharedStrings[parseInt(vm[1])] || '') : vm[1]
      }
      cells[col] = val.trim()
    }
    rows.push(cells)
  }

  if (!rows.length) return { headers: [], data: [] }

  const maxCol = Math.max(...rows.map(r => Math.max(...Object.keys(r).map(Number), 0)))
  const headers = []
for (let c = 0; c <= maxCol; c++) headers.push((rows[0][c] || `col_${c}`).trim())

// Find columns that have actual meaningful data (not all empty)
const usefulCols = []
for (let c = 0; c <= maxCol; c++) {
  const hasAnyData = rows.slice(1).some(r => r[c] && r[c].trim() !== '')
  const header = headers[c]
  // Skip junk columns: numbered headers like "1","2" or col_N pattern
  const isJunk = /^col_\d+$/i.test(header) || /^\d+$/.test(header)
  if (hasAnyData && header && !isJunk) usefulCols.push(c)
}

// Rebuild headers using only useful columns
const cleanHeaders = usefulCols.map(c => headers[c])

const data = []
for (let i = 1; i < rows.length; i++) {
  const row = {}
  let hasData = false
  for (const c of usefulCols) {
    row[headers[c]] = (rows[i][c] || '').trim()
    if (rows[i][c]) hasData = true
  }
  if (hasData) data.push(row)
}

return { headers: cleanHeaders, data }

  return { headers, data }
}

export async function parseXLSX(file) {
  const buf = await file.arrayBuffer()
  const zip = await JSZip.loadAsync(buf)

  const ssXml = await zip.file('xl/sharedStrings.xml')?.async('string') || ''
  const sharedStrings = parseSharedStrings(ssXml)

  const wbXml = await zip.file('xl/workbook.xml').async('string')
  const wbRels = await zip.file('xl/_rels/workbook.xml.rels').async('string')

  const relMap = {}
  ;[...wbRels.matchAll(/<Relationship\s[^>]*Id="([^"]*)"[^>]*Target="([^"]*)"[^>]*/g)]
    .forEach(m => { relMap[m[1]] = m[2] })

  const sheetEls = [...wbXml.matchAll(/<sheet\s[^>]*name="([^"]*)"[^>]*r:id="([^"]*)"[^>]*/g)]
  const sheets = {}
  const sheetNames = []
  const sheetHeaders = {}

  for (const m of sheetEls) {
    const name = m[1], rId = m[2]
    const target = relMap[rId]
    if (!target) continue
    const path = target.startsWith('worksheets/') ? `xl/${target}` : `xl/worksheets/${target}`
    const wsXml = await zip.file(path)?.async('string') || ''
    const parsed = parseSheet(wsXml, sharedStrings)
    sheets[name] = parsed.data
    sheetHeaders[name] = parsed.headers
    sheetNames.push(name)
  }

  return { sheetNames, sheets, sheetHeaders }
}

export function detectDateCol(headers) {
  return headers.find(h => /^date$|exam.*date/i.test(h)) || null
}

export function detectTypeCol(headers) {
  return headers.find(h => /course.*type|^type$/i.test(h)) || null
}
export function detectRegCol(headers) {
  return (
    headers.find(h => /register.*num|reg.*no|roll|reg.*num|enroll|hall.*ticket/i.test(h)) ||
    headers.find(h => /^reg/i.test(h)) ||
    headers.find(h => {
      // pick the column whose first header word looks like a long number (register numbers are usually 10+ digits)
      return /^\d{10,}/.test(h)
    }) ||
    headers[0]
  )
}

export function parseDate(str) {
  if (!str) return null
  let m = String(str).match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/)
  if (m) return new Date(+m[3], +m[2] - 1, +m[1])
  m = String(str).match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3])
  const d = new Date(str)
  return isNaN(d) ? null : d
}

export function searchStudent(rows, headers, regNumber, manualRegCol = null) {
  const reg = regNumber.trim().toLowerCase()
  const regCol = manualRegCol || detectRegCol(headers)
  const dateCol = detectDateCol(headers)
  const typeCol = detectTypeCol(headers)

  const matched = rows.filter(r => {
    const rv = String(r[regCol] || '').trim().toLowerCase()
    return rv === reg || Object.values(r).some(v => String(v).trim().toLowerCase() === reg)
  })

  const withDates = matched
    .map(r => ({ ...r, _date: parseDate(dateCol ? r[dateCol] : null) }))
    .sort((a, b) => {
      if (!a._date) return 1
      if (!b._date) return -1
      return a._date - b._date
    })

  return { rows: withDates, regCol, dateCol, typeCol, allCols: headers }
}