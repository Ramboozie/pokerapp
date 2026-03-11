import { CreditCard, Eye, StopCircle, PlayCircle, ChevronRight, TrendingUp, TrendingDown } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { OUTCOME_STYLES, TELL_CATEGORY_COLOR } from '../constants/gameConstants.js'

function formatDuration(startedAt) {
  const ms = Date.now() - new Date(startedAt).getTime()
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function Dashboard({ navigate }) {
  const { activeSession, getSessionHands, getSessionTells, sessionPnL, endSession, sessions } = usePoker()

  if (!activeSession) {
    const recent = [...sessions]
      .filter(s => s.endedAt)
      .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
      .slice(0, 3)

    return (
      <div className="px-4 pt-12 pb-4">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-600/20 border border-emerald-600/30 mb-4">
            <span className="text-3xl">♠</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Poker Notes</h1>
          <p className="text-gray-500 text-sm mt-1">Live session tracker</p>
        </div>

        <button
          onClick={() => navigate('session-setup')}
          className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold text-lg py-4 rounded-2xl transition-colors shadow-lg shadow-emerald-900/40"
        >
          <PlayCircle size={22} />
          Start New Session
        </button>

        {recent.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Recent Sessions</h2>
            <div className="space-y-2">
              {recent.map(s => {
                const pnl = sessionPnL(s.id)
                const hands = getSessionHands(s.id)
                const tells = getSessionTells(s.id)
                return (
                  <button
                    key={s.id}
                    onClick={() => navigate('session-detail', { sessionId: s.id })}
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center justify-between active:bg-gray-800 transition-colors"
                  >
                    <div className="text-left">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{s.stakes} {s.gameType}</span>
                        {s.venue && <span className="text-gray-500 text-sm">· {s.venue}</span>}
                      </div>
                      <div className="text-gray-500 text-xs mt-0.5">
                        {new Date(s.startedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        {' · '}{hands.length} hands · {tells.length} tells
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {pnl !== 0 && (
                        <span className={`font-semibold text-sm ${pnl > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {pnl > 0 ? '+' : ''}{pnl}
                        </span>
                      )}
                      <ChevronRight size={16} className="text-gray-600" />
                    </div>
                  </button>
                )
              })}
            </div>
            <button
              onClick={() => navigate('history')}
              className="mt-3 w-full text-center text-emerald-500 text-sm py-2 active:text-emerald-400"
            >
              View all sessions →
            </button>
          </div>
        )}
      </div>
    )
  }

  const hands = getSessionHands(activeSession.id)
  const tells = getSessionTells(activeSession.id)
  const pnl = sessionPnL(activeSession.id)
  const recentTells = [...tells].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 4)

  return (
    <div className="px-4 pt-8 pb-4">
      <div className="flex items-start justify-between mb-5">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-medium text-emerald-400 uppercase tracking-wide">Live Session</span>
          </div>
          <h2 className="text-xl font-bold text-white">
            {activeSession.stakes} {activeSession.gameType}
            {activeSession.venue ? ` · ${activeSession.venue}` : ''}
          </h2>
          <p className="text-gray-500 text-sm">{formatDuration(activeSession.startedAt)}</p>
        </div>
        <button
          onClick={() => {
            if (confirm('End this session?')) { endSession(); navigate('dashboard') }
          }}
          className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-red-400 text-sm font-medium px-3 py-2 rounded-xl active:bg-gray-700"
        >
          <StopCircle size={15} />
          End
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-5">
        <StatCard label="Hands" value={hands.length} />
        <StatCard label="Tells" value={tells.length} />
        <StatCard
          label="P&L"
          value={pnl === 0 ? '—' : `${pnl > 0 ? '+' : ''}${pnl}`}
          valueClass={pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 mb-6">
        <button
          onClick={() => navigate('hand')}
          className="flex flex-col items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold py-5 rounded-2xl transition-colors shadow-lg shadow-emerald-900/40"
        >
          <CreditCard size={24} />
          <span className="text-base">Log Hand</span>
        </button>
        <button
          onClick={() => navigate('tell')}
          className="flex flex-col items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold py-5 rounded-2xl transition-colors shadow-lg shadow-blue-900/40"
        >
          <Eye size={24} />
          <span className="text-base">Log Tell</span>
        </button>
      </div>

      {recentTells.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Recent Tells</h3>
            <button
              onClick={() => navigate('session-detail', { sessionId: activeSession.id, tab: 'tells' })}
              className="text-emerald-500 text-xs"
            >
              View all
            </button>
          </div>
          <div className="space-y-2">
            {recentTells.map(tell => (
              <TellRow key={tell.id} tell={tell} navigate={navigate} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, valueClass = 'text-white' }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
      <div className={`text-xl font-bold ${valueClass}`}>{value}</div>
      <div className="text-gray-500 text-xs mt-0.5">{label}</div>
    </div>
  )
}

function TellRow({ tell, navigate }) {
  const { updateTell } = usePoker()
  const catColor = TELL_CATEGORY_COLOR[tell.tellCategory] || 'bg-gray-700 text-gray-400 border-gray-600'
  const outcomeStyle = OUTCOME_STYLES[tell.outcome] || OUTCOME_STYLES.pending

  const cycleOutcome = (e) => {
    e.stopPropagation()
    const next = { pending: 'accurate', accurate: 'inaccurate', inaccurate: 'pending' }
    updateTell(tell.id, { outcome: next[tell.outcome] || 'pending' })
  }

  return (
    <div
      className="bg-gray-900 border border-gray-800 rounded-xl p-3 flex items-center gap-3"
      onClick={() => navigate('session-detail', { sessionId: tell.sessionId, tab: 'tells' })}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${catColor}`}>
            {tell.tellCategory}
          </span>
          <span className="text-gray-500 text-xs">{tell.playerLabel || 'Unknown'}</span>
          <span className="text-gray-600 text-xs ml-auto">{formatTime(tell.timestamp)}</span>
        </div>
        <p className="text-gray-300 text-sm truncate">{tell.tellDescription || '—'}</p>
        <div className="flex items-center gap-1 mt-1">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={`text-xs ${i < tell.confidence ? 'text-yellow-400' : 'text-gray-700'}`}>★</span>
          ))}
        </div>
      </div>
      <button
        onClick={cycleOutcome}
        className={`shrink-0 text-[10px] font-semibold px-2 py-1 rounded-lg ${outcomeStyle.badge}`}
      >
        {outcomeStyle.label}
      </button>
    </div>
  )
}
