import { useState } from 'react'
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
      const preferred = parsed.sheetNames.find(n => /overall/i.test(n)) || parsed.sheetNames[0]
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

  const currentHeaders = selectedSheet ? sheetHeaders[selectedSheet] : []
  const autoRegCol = currentHeaders.length ? detectRegCol(currentHeaders) : null

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

      {/* Header */}
      <header style={{
        borderBottom: '1px solid #1e1e1e',
        padding: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '8px',
            background: '#e8c84a', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '16px'
          }}>📅</div>
          <span style={{ fontWeight: '600', fontSize: '16px' }}>ExamSlot</span>
        </div>
        <span style={{ color: '#555', fontSize: '13px' }}>Built for students, by a student</span>
      </header>

      {/* Main */}
      <main style={{ flex: 1, maxWidth: '900px', width: '100%', margin: '0 auto', padding: '60px 20px' }}>

        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: '60px' }}>
          <h1 style={{ fontSize: '42px', fontWeight: '700', marginBottom: '16px', lineHeight: '1.2' }}>
            Find your exam schedule<br />
            <span style={{ color: '#e8c84a' }}>in seconds</span>
          </h1>
          <p style={{ color: '#666', fontSize: '16px', maxWidth: '480px', margin: '0 auto' }}>
            Upload your college timetable Excel, enter your register number — done.
          </p>
        </div>

        {/* Upload */}
        <div
          onClick={() => document.getElementById('fileInput').click()}
          style={{
            border: '2px dashed #2a2a2a',
            borderRadius: '16px',
            padding: '48px 20px',
            textAlign: 'center',
            cursor: 'pointer',
            marginBottom: '24px',
            transition: 'border-color 0.2s',
            background: '#111'
          }}
          onMouseEnter={e => e.currentTarget.style.borderColor = '#e8c84a'}
          onMouseLeave={e => e.currentTarget.style.borderColor = '#2a2a2a'}
        >
          <div style={{ fontSize: '36px', marginBottom: '12px' }}>📂</div>
          <p style={{ fontSize: '16px', marginBottom: '6px', fontWeight: '500' }}>
            {fileName ? `✅ ${fileName}` : 'Click to upload your Excel timetable'}
          </p>
          <p style={{ color: '#555', fontSize: '13px' }}>Supports .xlsx</p>
          <input id="fileInput" type="file" accept=".xlsx" style={{ display: 'none' }} onChange={handleFile} />
        </div>

        {loading && (
          <p style={{ color: '#888', textAlign: 'center', marginBottom: '24px' }}>Reading file...</p>
        )}

        {/* Sheet Selector */}
        {sheetNames.length > 1 && (
          <div style={{ marginBottom: '24px' }}>
            <p style={{ color: '#666', marginBottom: '10px', fontSize: '13px' }}>Select sheet:</p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {sheetNames.map(name => (
                <button key={name} onClick={() => { setSelectedSheet(name); setResult(null); setError(null); setManualRegCol(null) }}
                  style={{
                    padding: '6px 16px', borderRadius: '99px', border: '1px solid',
                    borderColor: selectedSheet === name ? '#e8c84a' : '#2a2a2a',
                    background: selectedSheet === name ? '#e8c84a' : 'transparent',
                    color: selectedSheet === name ? '#000' : '#666',
                    cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit'
                  }}>
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Manual Register Column Picker */}
        {currentHeaders.length > 0 && (
          <div style={{ marginBottom: '24px', background: '#111', borderRadius: '10px', padding: '16px' }}>
            <p style={{ color: '#666', fontSize: '13px', marginBottom: '8px' }}>
              Register number column —{' '}
              <span style={{ color: '#e8c84a' }}>
                auto detected: <strong>{manualRegCol || autoRegCol}</strong>
              </span>
              {' '}(change if wrong)
            </p>
            <select
              value={manualRegCol || autoRegCol || ''}
              onChange={e => setManualRegCol(e.target.value)}
              style={{
                background: '#1a1a1a', color: '#f0f0f0', border: '1px solid #2a2a2a',
                borderRadius: '8px', padding: '8px 12px', fontSize: '13px',
                fontFamily: 'inherit', cursor: 'pointer', outline: 'none'
              }}
            >
              {currentHeaders.map(h => (
                <option key={h} value={h}>{h}</option>
              ))}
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
                flex: 1, padding: '14px 18px', borderRadius: '10px',
                border: '1px solid #2a2a2a', background: '#111',
                color: '#f0f0f0', fontSize: '15px', fontFamily: 'inherit', outline: 'none'
              }}
            />
            <button onClick={handleFind}
              style={{
                padding: '14px 28px', borderRadius: '10px', border: 'none',
                background: '#e8c84a', color: '#000', fontSize: '15px',
                fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit'
              }}>
              Find
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(244,67,54,0.1)', border: '1px solid rgba(244,67,54,0.2)',
            borderRadius: '10px', padding: '14px 18px', marginBottom: '24px', color: '#f44336'
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div>
            {/* Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '24px' }}>
              {[
                { label: 'Total Exams', value: result.rows.length },
                { label: 'Theory', value: result.rows.filter(r => result.typeCol && /theory/i.test(r[result.typeCol])).length },
                { label: 'Practical', value: result.rows.filter(r => result.typeCol && /practical/i.test(r[result.typeCol])).length },
                { label: 'Student', value: result.rows[0]?.[result.allCols.find(c => /student.*name|^name$/i.test(c))] || '—' },
              ].map(card => (
                <div key={card.label} style={{
                  background: '#111', borderRadius: '10px', padding: '16px',
                  border: '1px solid #1e1e1e'
                }}>
                  <div style={{ fontSize: '11px', color: '#555', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{card.label}</div>
                  <div style={{ fontSize: '22px', fontWeight: '600', color: '#f0f0f0' }}>{card.value}</div>
                </div>
              ))}
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid #1e1e1e' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#111' }}>
                    {result.allCols.map(col => (
                      <th key={col} style={{
                        padding: '12px 16px', textAlign: 'left', color: '#555',
                        fontWeight: '500', borderBottom: '1px solid #1e1e1e',
                        whiteSpace: 'nowrap', fontSize: '11px',
                        textTransform: 'uppercase', letterSpacing: '0.05em'
                      }}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i} style={{ background: i % 2 === 0 ? 'transparent' : '#0d0d0d' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#161616'}
                      onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : '#0d0d0d'}
                    >
                      {result.allCols.map(col => (
                        <td key={col} style={{
                          padding: '12px 16px', borderBottom: '1px solid #161616',
                          color: '#ccc', whiteSpace: 'nowrap'
                        }}>
                          {col === result.typeCol ? (
                            <span style={{
                              padding: '3px 10px', borderRadius: '99px', fontSize: '12px', fontWeight: '500',
                              background: /practical/i.test(row[col]) ? 'rgba(46,138,94,0.2)' : 'rgba(58,110,168,0.2)',
                              color: /practical/i.test(row[col]) ? '#4caf50' : '#64b5f6'
                            }}>
                              {row[col] || '—'}
                            </span>
                          ) : col === result.dateCol ? (
                            <span style={{ color: '#e8c84a', fontWeight: '500' }}>{row[col] || '—'}</span>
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
        borderTop: '1px solid #1e1e1e', padding: '32px 20px',
        textAlign: 'center'
      }}>
        <p style={{ color: '#555', fontSize: '13px', marginBottom: '4px' }}>
  Built by <span style={{ color: '#e8c84a', fontWeight: '500' }}>Nanthikashree T</span>
{' '}
<span style={{ color: '#444', fontSize: '12px' }}>(B.E CSE)</span>
  {' · '}
  <a href="https://www.linkedin.com/in/nanthikashree-thennarasan-2765223a9/" target="_blank" rel="noreferrer"
    style={{ color: '#555', textDecoration: 'none' }}
    onMouseEnter={e => e.currentTarget.style.color = '#e8c84a'}
    onMouseLeave={e => e.currentTarget.style.color = '#555'}
  >linkedin.com/in/nanthikashree</a>
  {' · '}
  <a href="mailto:nanthikashree@gmail.com"
    style={{ color: '#555', textDecoration: 'none' }}
    onMouseEnter={e => e.currentTarget.style.color = '#e8c84a'}
    onMouseLeave={e => e.currentTarget.style.color = '#555'}
  >nanthikashree@gmail.com</a>
</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginTop: '12px' }}>
          {[
            { label: 'LinkedIn', href: 'https://www.linkedin.com/in/nanthikashree-thennarasan-2765223a9/' },
            { label: 'GitHub', href: 'https://github.com/Nanthikashree' },
            { label: 'Email', href: 'mailto:nanthikashree@gmail.com' },
          ].map(link => (
            <a key={link.label} href={link.href} target="_blank" rel="noreferrer"
              style={{ color: '#555', fontSize: '13px', textDecoration: 'none' }}
              onMouseEnter={e => e.currentTarget.style.color = '#e8c84a'}
              onMouseLeave={e => e.currentTarget.style.color = '#555'}
            >
              {link.label}
            </a>
          ))}
        </div>
        <p style={{ color: '#333', fontSize: '12px', marginTop: '16px' }}>
          ExamSlot — made with ❤️ for students
        </p>
      </footer>

    </div>
  )
}

export default App