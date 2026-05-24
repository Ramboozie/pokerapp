import { useState, useEffect } from 'react'
import { usePoker } from '../store/PokerContext.jsx'

function formatDuration(startedAt, manualMinutes = null) {
  if (manualMinutes !== null) {
    const h = Math.floor(manualMinutes / 60)
    const m = manualMinutes % 60
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }
  const ms = Date.now() - new Date(startedAt).getTime()
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export default function EndSession({ navigate }) {
  const { activeSession, endSession, getSessionHands } = usePoker()
  const [sessionResult, setSessionResult] = useState('')
  const [endNotes, setEndNotes] = useState('')
  const [manualHours, setManualHours] = useState('')
  const [manualMinutes, setManualMinutes] = useState('')

  useEffect(() => {
    if (!activeSession) navigate('dashboard')
  }, [activeSession])

  if (!activeSession) return null

  const hands  = getSessionHands(activeSession.id)
  const net    = Number(sessionResult) || 0
  const hasResult = sessionResult !== ''

  const handleEnd = () => {
    const totalMinutes = (manualHours ? Number(manualHours) * 60 : 0) + (manualMinutes ? Number(manualMinutes) : 0)
    const resultData = {
      ...(hasResult ? { sessionNet: net } : {}),
      ...(endNotes.trim() ? { endNotes: endNotes.trim() } : {}),
      ...(totalMinutes > 0 ? { manualMinutes: totalMinutes } : {}),
    }
    endSession(resultData)
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gray-950">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-600/20 border border-red-600/30 mb-4">
            <span className="text-2xl">♠</span>
          </div>
          <h1 className="text-xl font-bold text-white">End Session?</h1>
          <p className="text-gray-500 text-sm mt-1">This will close your current session</p>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Stakes</span>
            <span className="text-white font-medium">{activeSession.stakes} {activeSession.gameType}</span>
          </div>
          {activeSession.venue && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Venue</span>
              <span className="text-white font-medium">{activeSession.venue}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Duration</span>
            <span className="text-white font-medium">{formatDuration(activeSession.startedAt, (manualHours || manualMinutes) ? (Number(manualHours) * 60 + Number(manualMinutes)) : null)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Hands logged</span>
            <span className="text-white font-medium">{hands.length}</span>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-400">Session Result (optional)</p>
          <input
            type="number" inputMode="numeric" value={sessionResult}
            onChange={e => setSessionResult(e.target.value)}
            placeholder="e.g. +250 or -150"
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-emerald-600"
          />
          {hasResult && (
            <div className="flex justify-between items-center bg-gray-900 border border-gray-800 rounded-xl px-4 py-3">
              <span className="text-sm text-gray-500">Net result</span>
              <span className={`text-lg font-bold ${net > 0 ? 'text-emerald-400' : net < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                {net > 0 ? '+' : ''}${net}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-400">Override Duration (optional)</p>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs text-gray-600 mb-1 block">Hours</label>
              <select
                value={manualHours}
                onChange={e => setManualHours(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-600"
              >
                <option value="">--</option>
                {Array.from({ length: 25 }, (_, i) => (
                  <option key={i} value={i}>{i}h</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="text-xs text-gray-600 mb-1 block">Minutes</label>
              <select
                value={manualMinutes}
                onChange={e => setManualMinutes(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-600"
              >
                <option value="">--</option>
                {[0, 15, 30, 45].map(m => (
                  <option key={m} value={m}>{m.toString().padStart(2, '0')}m</option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-600">Leave blank to use actual time elapsed</p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-400">Session End Notes (optional)</p>
          <textarea
            value={endNotes}
            onChange={e => setEndNotes(e.target.value)}
            placeholder="Key takeaways, mistakes, table notes..."
            rows={3}
            maxLength={5000}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-emerald-600 resize-none"
          />
          {endNotes.length > 4500 && (
            <p className="text-gray-600 text-xs text-right">{endNotes.length}/5000</p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => navigate('dashboard')}
            className="flex-1 bg-gray-800 border border-gray-700 text-gray-300 font-semibold py-3.5 rounded-2xl active:bg-gray-700"
          >
            Cancel
          </button>
          <button
            onClick={handleEnd}
            className="flex-1 bg-red-600 text-white font-semibold py-3.5 rounded-2xl active:bg-red-700"
          >
            End Session
          </button>
        </div>
      </div>
    </div>
  )
}
