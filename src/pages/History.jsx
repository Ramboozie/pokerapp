import { ChevronRight, Trash2, Download, Upload, FileSpreadsheet } from 'lucide-react'
import { useRef, useState } from 'react'
import { usePoker } from '../store/PokerContext.jsx'
import { CSV_HEADER, buildSessionRows, downloadCSV } from '../utils/csvExport.js'

const STORAGE_KEY = 'poker-notes-v1'

function formatDate(iso) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatDuration(startedAt, endedAt, manualMinutes = null) {
  if (manualMinutes !== null) {
    const h = Math.floor(manualMinutes / 60)
    const m = manualMinutes % 60
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }
  const ms = new Date(endedAt || Date.now()).getTime() - new Date(startedAt).getTime()
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export default function History({ navigate }) {
  const { sessions, getSessionHands, sessionPnL, deleteSession, activeSessionId } = usePoker()
  const restoreRef = useRef(null)
  const [confirmingSessionId, setConfirmingSessionId] = useState(null)
  const [confirmingBackup, setConfirmingBackup] = useState(false)

  const handleExportAllCSV = () => {
    const sorted = [...sessions].sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt))
    const rows = [CSV_HEADER]
    sorted.forEach(s => {
      const sessionHands = getSessionHands(s.id)
      rows.push(...buildSessionRows(s, sessionHands))
    })
    const stamp = new Date().toISOString().slice(0, 10)
    downloadCSV(rows, `poker-notes-all-sessions-${stamp}.csv`)
  }

  const handleBackup = () => {
    const data = localStorage.getItem(STORAGE_KEY) || '{}'
    const blob = new Blob([data], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `poker-notes-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleRestore = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result)
        if (!parsed.sessions || !parsed.hands) {
          alert('Invalid backup file.')
          return
        }
        if (confirm(`Restore ${parsed.sessions.length} sessions and ${parsed.hands.length} hands? This will replace your current data.`)) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed))
          window.location.reload()
        }
      } catch {
        alert('Could not read backup file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const sorted = [...sessions].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))

  return (
    <div className="px-4 pt-8 pb-4">
      <div className="mb-5 space-y-3">
        <h1 className="text-xl font-bold text-white">Session History</h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleExportAllCSV} disabled={sessions.length === 0}
            className="flex items-center gap-1.5 bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 text-xs font-medium px-3 py-2 rounded-xl active:bg-emerald-600/30 disabled:opacity-40 disabled:bg-gray-800 disabled:border-gray-700 disabled:text-gray-600">
            <FileSpreadsheet size={13} />
            Export CSV
          </button>
          {confirmingBackup ? (
            <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 px-3 py-2 rounded-xl">
              <span className="text-gray-400 text-xs">Back up all sessions?</span>
              <button onClick={() => { handleBackup(); setConfirmingBackup(false) }} className="text-emerald-400 text-xs font-semibold px-1 active:text-emerald-300">Yes</button>
              <button onClick={() => setConfirmingBackup(false)} className="text-gray-400 text-xs font-semibold px-1 active:text-gray-300">No</button>
            </div>
          ) : (
            <button onClick={() => setConfirmingBackup(true)}
              className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-gray-300 text-xs font-medium px-3 py-2 rounded-xl active:bg-gray-700">
              <Download size={13} />
              Backup
            </button>
          )}
          <button onClick={() => restoreRef.current?.click()}
            className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-gray-300 text-xs font-medium px-3 py-2 rounded-xl active:bg-gray-700">
            <Upload size={13} />
            Restore
          </button>
          <input ref={restoreRef} type="file" accept=".json" className="hidden" onChange={handleRestore} />
        </div>
      </div>

      {sorted.length === 0 && (
        <div className="text-center py-16 text-gray-600">
          <div className="text-4xl mb-3">♠</div>
          <p className="text-sm">No sessions yet</p>
        </div>
      )}

      <div className="space-y-3">
        {sorted.map(s => {
          const hands = getSessionHands(s.id)
          const pnl = sessionPnL(s.id)
          const isActive = s.id === activeSessionId
          const reads = hands.filter(h => h.liveRead)
          const accurateTells = reads.filter(h => h.liveRead.outcome === 'correct').length
          const resolvedTells = reads.filter(h => h.liveRead.outcome === 'correct' || h.liveRead.outcome === 'incorrect').length

          return (
            <div
              key={s.id}
              className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden"
            >
              <button
                onClick={() => navigate('session-detail', { sessionId: s.id })}
                className="w-full p-4 flex items-start justify-between active:bg-gray-800 transition-colors text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {isActive && (
                      <span className="text-[10px] font-semibold bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 px-1.5 py-0.5 rounded">
                        LIVE
                      </span>
                    )}
                    <span className="font-semibold text-white">{s.stakes} {s.gameType}</span>
                    {s.venue && <span className="text-gray-500 text-sm truncate">· {s.venue}</span>}
                  </div>
                  <div className="text-gray-500 text-xs">
                    {formatDate(s.startedAt)}
                    {s.endedAt && ` · ${formatDuration(s.startedAt, s.endedAt, s.manualMinutes)}`}
                  </div>
                  <div className="flex items-center gap-3 mt-2">
                    <Stat label="Hands" value={hands.length} />
                    <Stat label="Reads" value={reads.length} />
                    {resolvedTells > 0 && (
                      <Stat
                        label="Accuracy"
                        value={`${Math.round((accurateTells / resolvedTells) * 100)}%`}
                        color={accurateTells / resolvedTells >= 0.6 ? 'text-emerald-400' : 'text-yellow-400'}
                      />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 ml-3">
                  {pnl !== 0 && (
                    <span className={`font-bold text-base ${pnl > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {pnl > 0 ? '+' : ''}{pnl}
                    </span>
                  )}
                  <ChevronRight size={16} className="text-gray-600" />
                </div>
              </button>

              {!isActive && (
                <div className="border-t border-gray-800 px-4 py-2 flex justify-end">
                  {confirmingSessionId === s.id ? (
                    <div className="flex items-center gap-3">
                      <span className="text-gray-400 text-xs">Delete session?</span>
                      <button
                        onClick={() => { deleteSession(s.id); setConfirmingSessionId(null) }}
                        className="text-red-400 text-xs font-semibold px-1 active:text-red-300"
                      >Yes</button>
                      <button
                        onClick={() => setConfirmingSessionId(null)}
                        className="text-gray-400 text-xs font-semibold px-1 active:text-gray-300"
                      >No</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmingSessionId(s.id)}
                      className="flex items-center gap-1.5 text-red-500/70 text-xs py-1 active:text-red-400"
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Stat({ label, value, color = 'text-gray-300' }) {
  return (
    <div className="text-xs">
      <span className={`font-semibold ${color}`}>{value}</span>
      <span className="text-gray-600 ml-0.5">{label}</span>
    </div>
  )
}
