import { useState } from 'react'
import html2canvas from 'html2canvas'
import { parseXLSX, searchStudent, detectRegCol } from './parser'

function App() {
  const [sheetNames, setSheetNames] = useState([])
  const [sheets, setSheets] = useState({})
  const [sheetHeaders, setSheetHeaders] = useState({})
  const [selectedSheet, setSelectedSheet] = useState(null)
  const [fileName, setFileName] = useState(null)
  const [regNumber, setRegNumber] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [manualRegCol, setManualRegCol] = useState(null)

  async function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setLoading(true)
    setResult(null)
    setError(null)
    setManualRegCol(null)
    try {
      const parsed = await parseXLSX(file)
      setSheetNames(parsed.sheetNames)
      setSheets(parsed.sheets)
      setSheetHeaders(parsed.sheetHeaders)
      setFileName(file.name)
      const preferred = parsed.sheetNames.find(n => /^overall$/i.test(n)) || parsed.sheetNames.find(n => /overall/i.test(n)) || parsed.sheetNames[0]
      setSelectedSheet(preferred)
    } catch (err) {
      setError('Could not read file. Make sure it is a valid .xlsx file.')
    }
    setLoading(false)
  }

  function handleFind() {
    setError(null)
    setResult(null)
    if (!selectedSheet || !regNumber.trim()) return
    const rows = sheets[selectedSheet]
    const headers = sheetHeaders[selectedSheet]
    const found = searchStudent(rows, headers, regNumber, manualRegCol)
    if (!found.rows.length) {
      setError('No exams found. Check your register number or try a different sheet.')
      return
    }
    setResult(found)
  }

  async function handleDownload() {
    const el = document.getElementById('results-card')
    if (!el) return
    const canvas = await html2canvas(el, {
      backgroundColor: '#080818',
      scale: 2,
      scrollX: 0,
      scrollY: -window.scrollY,
      windowWidth: el.scrollWidth,
      width: el.scrollWidth,
      useCORS: true
    })
    const link = document.createElement('a')
    link.download = `${regNumber}_schedule.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const currentHeaders = selectedSheet ? sheetHeaders[selectedSheet] : []
  const HIDDEN_COLS = col => /student.*name|^name$/i.test(col) || /24.*reg.*course|reg.*course.*code/i.test(col)
  const autoRegCol = currentHeaders.length ? detectRegCol(currentHeaders) : null

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'linear-gradient(135deg, #080818 0%, #0f0f2e 50%, #080818 100%)', minWidth: '100%' }}>

      {/* Header */}
      <header style={{
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        padding: '18px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backdropFilter: 'blur(10px)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: 'rgba(8,8,24,0.85)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '34px', height: '34px', borderRadius: '10px',
            background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px'
          }}>📅</div>
          <span style={{ fontWeight: '700', fontSize: '17px', letterSpacing: '-0.3px' }}>ExamSlot</span>
        </div>
        <span style={{ color: '#555', fontSize: '13px' }}>Built for students, by a student</span>
      </header>

      {/* Main */}
      <main style={{ flex: 1, maxWidth: '920px', width: '100%', margin: '0 auto', padding: '70px 20px' }}>

        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: '64px' }}>
          <div style={{
            display: 'inline-block', padding: '6px 16px', borderRadius: '99px',
            background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.2)',
            color: '#a78bfa', fontSize: '13px', marginBottom: '24px'
          }}>
            ✦ No more searching through 1000 rows
          </div>
          <h1 style={{
            fontSize: '52px', fontWeight: '700', marginBottom: '20px',
            lineHeight: '1.15', letterSpacing: '-1px',
            fontFamily: 'DM Serif Display, serif'
          }}>
            Find your exam schedule<br />
            <span style={{
              background: 'linear-gradient(90deg, #a78bfa, #60a5fa, #34d399)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>in seconds</span>
          </h1>
          <p style={{ color: '#666', fontSize: '16px', maxWidth: '440px', margin: '0 auto', lineHeight: '1.6' }}>
            Upload your college timetable Excel, enter your register number — get your schedule instantly.
          </p>
        </div>

        {/* Upload */}
        <div
          onClick={() => document.getElementById('fileInput').click()}
          style={{
            border: '1.5px dashed rgba(167,139,250,0.3)',
            borderRadius: '20px', padding: '48px 20px',
            textAlign: 'center', cursor: 'pointer', marginBottom: '24px',
            background: 'rgba(167,139,250,0.04)',
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = 'rgba(167,139,250,0.7)'
            e.currentTarget.style.background = 'rgba(167,139,250,0.08)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'rgba(167,139,250,0.3)'
            e.currentTarget.style.background = 'rgba(167,139,250,0.04)'
          }}
        >
          <div style={{ fontSize: '40px', marginBottom: '14px' }}>📂</div>
          <p style={{ fontSize: '16px', marginBottom: '6px', fontWeight: '500' }}>
            {fileName
              ? <span style={{ color: '#34d399' }}>✅ {fileName}</span>
              : 'Click to upload your Excel timetable'}
          </p>
          <p style={{ color: '#444', fontSize: '13px' }}>Supports .xlsx</p>
          <input id="fileInput" type="file" accept=".xlsx" style={{ display: 'none' }} onChange={handleFile} />
        </div>

        {loading && (
          <p style={{ color: '#666', textAlign: 'center', marginBottom: '24px' }}>Reading file...</p>
        )}

        {/* Sheet Selector */}
        {sheetNames.length > 1 && (
          <div style={{ marginBottom: '24px' }}>
            <p style={{ color: '#555', marginBottom: '10px', fontSize: '13px' }}>Select sheet:</p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {sheetNames.map(name => (
                <button key={name}
                  onClick={() => { setSelectedSheet(name); setResult(null); setError(null); setManualRegCol(null) }}
                  style={{
                    padding: '7px 18px', borderRadius: '99px', border: '1px solid',
                    borderColor: selectedSheet === name ? '#a78bfa' : 'rgba(255,255,255,0.1)',
                    background: selectedSheet === name ? 'rgba(167,139,250,0.15)' : 'transparent',
                    color: selectedSheet === name ? '#a78bfa' : '#555',
                    cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit', transition: 'all 0.15s'
                  }}>
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Manual Register Column Picker */}
        {currentHeaders.length > 0 && (
          <div style={{
            marginBottom: '24px', background: 'rgba(255,255,255,0.03)',
            borderRadius: '12px', padding: '16px', border: '1px solid rgba(255,255,255,0.06)'
          }}>
            <p style={{ color: '#555', fontSize: '13px', marginBottom: '8px' }}>
              Register number column —{' '}
              <span style={{ color: '#a78bfa' }}>auto detected: <strong>{manualRegCol || autoRegCol}</strong></span>
              {' '}(change if wrong)
            </p>
            <select
              value={manualRegCol || autoRegCol || ''}
              onChange={e => setManualRegCol(e.target.value)}
              style={{
                background: '#111', color: '#f0f0f0', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px', padding: '8px 12px', fontSize: '13px',
                fontFamily: 'inherit', cursor: 'pointer', outline: 'none'
              }}>
              {currentHeaders.map(h => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
        )}

        {/* Search */}
        {selectedSheet && (
          <div style={{ display: 'flex', gap: '10px', marginBottom: '24px' }}>
            <input
              type="text"
              placeholder="Enter your register number"
              value={regNumber}
              onChange={e => setRegNumber(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleFind()}
              style={{
                flex: 1, padding: '14px 20px', borderRadius: '12px',
                border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)',
                color: '#f0f0f0', fontSize: '15px', fontFamily: 'inherit', outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={e => e.target.style.borderColor = '#a78bfa'}
              onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
            />
            <button onClick={handleFind}
              style={{
                padding: '14px 28px', borderRadius: '12px', border: 'none',
                background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
                color: '#fff', fontSize: '15px', fontWeight: '600',
                cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '-0.2px'
              }}>
              Find
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(244,67,54,0.08)', border: '1px solid rgba(244,67,54,0.2)',
            borderRadius: '12px', padding: '14px 18px', marginBottom: '24px', color: '#f87171'
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div id="results-card" style={{ background: '#080818', borderRadius: '20px', padding: '24px' }}>

            {/* Download button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
              <button onClick={handleDownload}
                style={{
                  padding: '10px 20px', borderRadius: '8px',
                  border: '1px solid rgba(167,139,250,0.4)',
                  background: 'rgba(167,139,250,0.1)', color: '#a78bfa',
                  fontSize: '13px', fontWeight: '500', cursor: 'pointer', fontFamily: 'inherit'
                }}>
                ⬇️ Download as Image
              </button>
            </div>

            {/* Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '24px' }}>
              {[
                { label: 'Total Exams', value: result.rows.length, color: '#a78bfa' },
                { label: 'Theory', value: result.rows.filter(r => result.typeCol && /theory/i.test(r[result.typeCol])).length, color: '#60a5fa' },
                { label: 'Practical', value: result.rows.filter(r => result.typeCol && /practical/i.test(r[result.typeCol])).length, color: '#34d399' },
                { label: 'Student', value: result.rows[0]?.[result.allCols.find(c => /student.*name|^name$/i.test(c))] || '—', color: '#f9a8d4' },
              ].map(card => (
                <div key={card.label} style={{
                  background: 'rgba(255,255,255,0.03)', borderRadius: '12px',
                  padding: '16px 20px', border: '1px solid rgba(255,255,255,0.06)'
                }}>
                  <div style={{ fontSize: '11px', color: '#555', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{card.label}</div>
                  <div style={{ fontSize: '22px', fontWeight: '600', color: card.color }}>{card.value}</div>
                </div>
              ))}
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.07)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'rgba(167,139,250,0.08)' }}>
                    {result.allCols.filter(col => !HIDDEN_COLS(col)).map(col => (
  <th key={col} style={{
                        padding: '13px 16px', textAlign: 'left', color: '#a78bfa',
                        fontWeight: '600', borderBottom: '1px solid rgba(255,255,255,0.07)',
                        whiteSpace: 'nowrap', fontSize: '11px',
                        textTransform: 'uppercase', letterSpacing: '0.06em'
                      }}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i}
                      style={{ background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(167,139,250,0.06)'}
                      onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)'}
                    >
                      {result.allCols.filter(col => !HIDDEN_COLS(col)).map(col => (
  <td key={col} style={{
                          padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.04)',
                          color: '#ccc', whiteSpace: 'nowrap'
                        }}>
                          {col === result.typeCol ? (
                            <span style={{
                              padding: '3px 12px', borderRadius: '99px', fontSize: '12px', fontWeight: '500',
                              background: /practical/i.test(row[col]) ? 'rgba(52,211,153,0.15)' : 'rgba(96,165,250,0.15)',
                              color: /practical/i.test(row[col]) ? '#34d399' : '#60a5fa'
                            }}>
                              {row[col] || '—'}
                            </span>
                          ) : col === result.dateCol ? (
                            <span style={{ color: '#f9a8d4', fontWeight: '500' }}>{row[col] || '—'}</span>
                          ) : (
                            row[col] || '—'
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: '32px 20px', textAlign: 'center'
      }}>
        <p style={{ color: '#444', fontSize: '13px', marginBottom: '12px' }}>
          Built by{' '}
          <span style={{ color: '#a78bfa', fontWeight: '500' }}>Nanthikashree T</span>
          {' '}
          <span style={{ color: '#333', fontSize: '12px' }}>(B.E CSE)</span>
          {' · '}
          <a href="https://www.linkedin.com/in/nanthikashree-thennarasan-2765223a9/" target="_blank" rel="noreferrer"
            style={{ color: '#444', textDecoration: 'none' }}
            onMouseEnter={e => e.currentTarget.style.color = '#a78bfa'}
            onMouseLeave={e => e.currentTarget.style.color = '#444'}>
            LinkedIn
          </a>
          {' · '}
          <a href="mailto:nanthikashree@gmail.com"
            style={{ color: '#444', textDecoration: 'none' }}
            onMouseEnter={e => e.currentTarget.style.color = '#a78bfa'}
            onMouseLeave={e => e.currentTarget.style.color = '#444'}>
            nanthikashree@gmail.com
          </a>
        </p>
        <p style={{ color: '#2a2a2a', fontSize: '12px' }}>ExamSlot — made with ❤️ for students</p>
      </footer>

    </div>
  )
}

export default App