import { CreditCard, StopCircle, PlayCircle, ChevronRight } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { TELL_CATEGORY_COLOR, RESULT_STYLES } from '../constants/gameConstants.js'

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
  const { activeSession, getSessionHands, sessionPnL, endSession, sessions } = usePoker()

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
                        {' · '}{hands.length} hands · {hands.filter(h => h.liveRead).length} reads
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
  const pnl = sessionPnL(activeSession.id)
  const recentReads = [...hands]
    .filter(h => h.liveRead)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 4)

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
          onClick={() => navigate('end-session')}
          className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-red-400 text-sm font-medium px-3 py-2 rounded-xl active:bg-gray-700"
        >
          <StopCircle size={15} />
          End
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-5">
        <StatCard label="Hands" value={hands.length} />
        <StatCard label="Reads" value={hands.filter(h => h.liveRead).length} />
        <StatCard
          label="P&L"
          value={pnl === 0 ? '—' : `${pnl > 0 ? '+' : ''}${pnl}`}
          valueClass={pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}
        />
      </div>

      <div className="mb-4">
        <button
          onClick={() => navigate('hand')}
          className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold py-5 rounded-2xl transition-colors shadow-lg shadow-emerald-900/40"
        >
          <CreditCard size={24} />
          <span className="text-lg">Log Hand</span>
        </button>
      </div>

      {(() => {
        const last = [...hands].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
        if (!last) return null
        const rStyle = RESULT_STYLES[last.result]
        const amt = Number(last.amount) || 0
        return (
          <div className="mb-5 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="text-xs text-gray-500 font-medium uppercase tracking-wide shrink-0">Last Hand</div>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {last.position && (
                <span className="text-xs font-semibold text-gray-300 bg-gray-800 border border-gray-700 px-2 py-0.5 rounded-lg">{last.position}</span>
              )}
              {rStyle && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${rStyle.bg} text-white`}>{rStyle.label}</span>
              )}
              {amt > 0 && (
                <span className={`text-xs font-semibold ${
                  last.result === 'won' || last.result === 'bluff-success' ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {last.result === 'won' || last.result === 'bluff-success' ? '+' : '-'}${amt}
                </span>
              )}
              {last.potSize > 0 && (
                <span className="text-xs text-gray-500 ml-auto">Pot ${last.potSize}</span>
              )}
            </div>
          </div>
        )
      })()}

      {recentReads.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Recent Live Reads</h3>
            <button
              onClick={() => navigate('session-detail', { sessionId: activeSession.id, tab: 'hands' })}
              className="text-emerald-500 text-xs"
            >
              View all
            </button>
          </div>
          <div className="space-y-2">
            {recentReads.map(hand => (
              <LiveReadRow key={hand.id} hand={hand} navigate={navigate} activeSession={activeSession} />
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

const OUTCOME_BADGE = {
  correct:   'bg-emerald-700/60 text-emerald-300',
  incorrect: 'bg-red-800/60 text-red-300',
}
const OUTCOME_CYCLE = { correct: 'incorrect', incorrect: 'correct' }

function LiveReadRow({ hand, navigate, activeSession }) {
  const { updateHand } = usePoker()
  const lr = hand.liveRead
  const catColor = TELL_CATEGORY_COLOR[lr.category] || 'bg-gray-700 text-gray-400 border-gray-600'

  const cycleOutcome = (e) => {
    e.stopPropagation()
    updateHand(hand.id, { liveRead: { ...lr, outcome: OUTCOME_CYCLE[lr.outcome] || 'correct' } })
  }

  return (
    <div
      className="bg-gray-900 border border-gray-800 rounded-xl p-3 flex items-center gap-3"
      onClick={() => navigate('session-detail', { sessionId: activeSession.id, tab: 'hands' })}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border capitalize ${catColor}`}>
            {lr.category}
          </span>
          <span className="text-gray-500 text-xs">{hand.position}</span>
          <span className="text-gray-600 text-xs ml-auto">{formatTime(hand.timestamp)}</span>
        </div>
        <p className="text-gray-300 text-sm truncate">{lr.finding || '—'}</p>
        <div className="flex items-center gap-0.5 mt-1">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={`text-xs ${i < lr.confidence ? 'text-yellow-400' : 'text-gray-700'}`}>★</span>
          ))}
        </div>
      </div>
      <button
        onClick={cycleOutcome}
        className={`shrink-0 text-[10px] font-semibold px-2 py-1 rounded-lg ${OUTCOME_BADGE[lr.outcome] || OUTCOME_BADGE.correct}`}
      >
        {lr.outcome} ↻
      </button>
    </div>
  )
}
