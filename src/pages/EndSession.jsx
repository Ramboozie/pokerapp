import { useState, useEffect } from 'react'
import { usePoker } from '../store/PokerContext.jsx'

function formatDuration(startedAt) {
  const ms = Date.now() - new Date(startedAt).getTime()
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export default function EndSession({ navigate }) {
  const { activeSession, endSession, getSessionHands, sessionPnL } = usePoker()
  const [ending, setEnding] = useState(false)

  useEffect(() => {
    if (!activeSession) {
      navigate('dashboard')
    }
  }, [activeSession])

  if (!activeSession) return null

  const hands = getSessionHands(activeSession.id)
  const pnl = sessionPnL(activeSession.id)

  const handleEnd = () => {
    setEnding(true)
    endSession()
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
            <span className="text-white font-medium">{formatDuration(activeSession.startedAt)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Hands</span>
            <span className="text-white font-medium">{hands.length}</span>
          </div>
          {pnl !== 0 && (
            <div className="flex justify-between text-sm border-t border-gray-800 pt-2 mt-2">
              <span className="text-gray-500">P&amp;L</span>
              <span className={`font-bold ${pnl > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {pnl > 0 ? '+' : ''}${Math.abs(pnl)}
              </span>
            </div>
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
