import { useState } from 'react'
import { ChevronLeft, Download, Trash2 } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { POSITION_COLORS, RESULT_STYLES, TELL_CATEGORY_COLOR, OUTCOME_STYLES } from '../constants/gameConstants.js'

function formatDate(iso) {
  return new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}
function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
function formatDuration(startedAt, endedAt) {
  const ms = new Date(endedAt || Date.now()).getTime() - new Date(startedAt).getTime()
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export default function SessionDetail({ navigate, params = {} }) {
  const { sessions, getSessionHands, getSessionTells, sessionPnL, updateTell, deleteHand, deleteTell } = usePoker()
  const [tab, setTab] = useState(params.tab || 'overview')

  const session = sessions.find(s => s.id === params.sessionId)
  if (!session) {
    return (
      <div className="px-4 pt-10 text-center text-gray-500">
        <p>Session not found.</p>
        <button onClick={() => navigate('history')} className="mt-4 text-emerald-500">← Back</button>
      </div>
    )
  }

  const hands = getSessionHands(session.id)
  const tells = getSessionTells(session.id)
  const pnl = sessionPnL(session.id)
  const accurateTells = tells.filter(t => t.outcome === 'accurate').length
  const resolvedTells = tells.filter(t => t.outcome !== 'pending').length
  const accuracy = resolvedTells > 0 ? Math.round((accurateTells / resolvedTells) * 100) : null

  const exportCSV = () => {
    const rows = [
      ['TYPE', 'TIME', 'POSITION', 'HERO_STACK', 'EFF_STACK', 'PLAYERS', 'POT', 'ACTION', 'RESULT', 'AMOUNT', 'NOTES',
       'PLAYER', 'CATEGORY', 'DESCRIPTION', 'CONFIDENCE', 'OUTCOME', 'TELL_NOTES'],
    ]
    hands.forEach(h => rows.push([
      'HAND', formatTime(h.timestamp), h.position, h.heroStack, h.effStack, h.numPlayers,
      h.potSize, `"${(h.action||'').replace(/"/g,'""')}"`, h.result, h.amount,
      `"${(h.notes||'').replace(/"/g,'""')}"`, '', '', '', '', '', '',
    ]))
    tells.forEach(t => rows.push([
      'TELL', formatTime(t.timestamp), '', '', '', '', '', '', '', '', '',
      t.playerLabel, t.tellCategory,
      `"${(t.tellDescription||'').replace(/"/g,'""')}"`,
      t.confidence, t.outcome,
      `"${(t.notes||'').replace(/"/g,'""')}"`,
    ]))
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `poker-session-${session.startedAt.slice(0,10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="pb-4">
      <div className="px-4 pt-6 pb-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => navigate('history')}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 text-gray-400 active:bg-gray-700"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 text-gray-300 text-sm font-medium px-3 py-2 rounded-xl active:bg-gray-700"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
        <h1 className="text-lg font-bold text-white">{session.stakes} {session.gameType}{session.venue ? ` · ${session.venue}` : ''}</h1>
        <p className="text-gray-500 text-sm">{formatDate(session.startedAt)} · {formatDuration(session.startedAt, session.endedAt)}</p>
        {session.notes && <p className="text-gray-400 text-sm mt-1 italic">"{session.notes}"</p>}
      </div>

      <div className="flex border-b border-gray-800">
        {['overview', 'hands', 'tells'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-3 text-sm font-semibold capitalize transition-colors
              ${tab === t ? 'text-emerald-400 border-b-2 border-emerald-400' : 'text-gray-500'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="px-4 pt-4">
        {tab === 'overview' && (
          <OverviewTab hands={hands} tells={tells} pnl={pnl} accuracy={accuracy} resolvedTells={resolvedTells} />
        )}
        {tab === 'hands' && (
          <HandsTab hands={hands} deleteHand={deleteHand} />
        )}
        {tab === 'tells' && (
          <TellsTab tells={tells} updateTell={updateTell} deleteTell={deleteTell} />
        )}
      </div>
    </div>
  )
}

function OverviewTab({ hands, tells, pnl, accuracy, resolvedTells }) {
  const wonHands = hands.filter(h => h.result === 'won').length
  const categoryCounts = tells.reduce((acc, t) => {
    acc[t.tellCategory] = (acc[t.tellCategory] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <BigStat label="Total Hands" value={hands.length} />
        <BigStat
          label="P&L"
          value={pnl === 0 ? '—' : `${pnl > 0 ? '+' : ''}$${Math.abs(pnl)}`}
          valueClass={pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}
        />
        <BigStat label="Total Tells" value={tells.length} />
        <BigStat
          label="Tell Accuracy"
          value={accuracy !== null ? `${accuracy}%` : '—'}
          sub={resolvedTells > 0 ? `${resolvedTells} resolved` : 'No resolved tells'}
          valueClass={accuracy !== null ? (accuracy >= 60 ? 'text-emerald-400' : 'text-yellow-400') : 'text-gray-500'}
        />
      </div>

      {Object.keys(categoryCounts).length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Tells by Category</h3>
          <div className="space-y-2">
            {Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).map(([cat, count]) => {
              const catTells = tells.filter(t => t.tellCategory === cat)
              const catResolved = catTells.filter(t => t.outcome !== 'pending')
              const catAccurate = catTells.filter(t => t.outcome === 'accurate').length
              const catAcc = catResolved.length > 0 ? Math.round((catAccurate / catResolved.length) * 100) : null
              return (
                <div key={cat} className="flex items-center gap-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded border capitalize ${TELL_CATEGORY_COLOR[cat]}`}>{cat}</span>
                  <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.min(100, count * 10)}%` }}
                    />
                  </div>
                  <span className="text-gray-400 text-xs w-4 text-right">{count}</span>
                  {catAcc !== null && (
                    <span className={`text-xs font-medium w-10 text-right ${catAcc >= 60 ? 'text-emerald-400' : 'text-yellow-400'}`}>
                      {catAcc}%
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {hands.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Hands by Result</h3>
          {['won', 'lost', 'chopped', 'folded'].map(r => {
            const count = hands.filter(h => h.result === r).length
            if (count === 0) return null
            const s = RESULT_STYLES[r]
            return (
              <div key={r} className="flex items-center gap-3 mb-2">
                <span className={`text-xs font-semibold w-14 ${s.text}`}>{s.label}</span>
                <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.bg}`}
                    style={{ width: `${(count / hands.length) * 100}%` }}
                  />
                </div>
                <span className="text-gray-400 text-xs w-4 text-right">{count}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function HandsTab({ hands, deleteHand }) {
  const sorted = [...hands].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  if (sorted.length === 0) {
    return <div className="text-center py-12 text-gray-600 text-sm">No hands logged yet</div>
  }
  return (
    <div className="space-y-2">
      {sorted.map(h => {
        const posColor = POSITION_COLORS[h.position] || 'bg-gray-700 text-gray-400 border-gray-600'
        const resStyle = RESULT_STYLES[h.result] || {}
        return (
          <div key={h.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${posColor}`}>{h.position}</span>
                <span className={`text-xs font-semibold ${resStyle.text || 'text-gray-400'}`}>
                  {resStyle.label}{(h.result === 'won' || h.result === 'lost') && h.amount ? ` $${h.amount}` : ''}
                </span>
                {h.numPlayers > 2 && <span className="text-gray-600 text-xs">{h.numPlayers}-way</span>}
                {h.potSize > 0 && <span className="text-gray-600 text-xs">Pot: ${h.potSize}</span>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-gray-600 text-xs">{formatTime(h.timestamp)}</span>
                <button onClick={() => deleteHand(h.id)} className="text-gray-700 active:text-red-400">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            {h.heroStack > 0 && (
              <div className="text-gray-600 text-xs mt-1">
                Stack: ${h.heroStack}{h.effStack > 0 ? ` · Eff: $${h.effStack}` : ''}
              </div>
            )}
            {h.action && <p className="text-gray-300 text-sm mt-1.5">{h.action}</p>}
            {h.notes && <p className="text-gray-500 text-xs mt-1 italic">{h.notes}</p>}
          </div>
        )
      })}
    </div>
  )
}

function TellsTab({ tells, updateTell, deleteTell }) {
  const sorted = [...tells].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  if (sorted.length === 0) {
    return <div className="text-center py-12 text-gray-600 text-sm">No tells logged yet</div>
  }

  const cycleOutcome = (tell) => {
    const next = { pending: 'accurate', accurate: 'inaccurate', inaccurate: 'pending' }
    updateTell(tell.id, { outcome: next[tell.outcome] || 'pending' })
  }

  return (
    <div className="space-y-2">
      {sorted.map(t => {
        const catColor = TELL_CATEGORY_COLOR[t.tellCategory] || 'bg-gray-700 text-gray-400 border-gray-600'
        const outcomeStyle = OUTCOME_STYLES[t.outcome] || OUTCOME_STYLES.pending
        return (
          <div key={t.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border capitalize ${catColor}`}>
                  {t.tellCategory}
                </span>
                <span className="text-gray-400 text-xs font-medium">{t.playerLabel || 'Unknown'}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-gray-600 text-xs">{formatTime(t.timestamp)}</span>
                <button onClick={() => deleteTell(t.id)} className="text-gray-700 active:text-red-400">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            <p className="text-gray-200 text-sm">{t.tellDescription}</p>
            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={`text-sm ${i < t.confidence ? 'text-yellow-400' : 'text-gray-700'}`}>★</span>
                ))}
              </div>
              <button
                onClick={() => cycleOutcome(t)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${outcomeStyle.badge}`}
              >
                {outcomeStyle.label} ↻
              </button>
            </div>
            {t.notes && <p className="text-gray-500 text-xs mt-1.5 italic">{t.notes}</p>}
          </div>
        )
      })}
    </div>
  )
}

function BigStat({ label, value, valueClass = 'text-white', sub }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className={`text-2xl font-bold ${valueClass}`}>{value}</div>
      <div className="text-gray-500 text-xs mt-0.5">{label}</div>
      {sub && <div className="text-gray-600 text-xs">{sub}</div>}
    </div>
  )
}
