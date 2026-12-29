import { useState } from 'react'
import { ChevronLeft, Download, Trash2 } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { POSITION_COLORS, RESULT_STYLES, TELL_CATEGORY_COLOR, OUTCOME_STYLES } from '../constants/gameConstants.js'
import { compoundLabel } from '../utils/pokerUtils.js'
import { hasAmount } from '../utils/handAmount.js'
import { CSV_HEADER, buildSessionRows, downloadCSV } from '../utils/csvExport.js'

const STREET_LABELS = { preflop: 'Pre', flop: 'Flop', turn: 'Turn', river: 'River' }
const STREET_KEYS   = ['preflop', 'flop', 'turn', 'river']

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
  const { sessions, getSessionHands, getSessionTells, sessionPnL, updateHand, updateTell, deleteHand, deleteTell } = usePoker()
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
  const handsWithRead = hands.filter(h => h.liveRead)
  const correctTells  = handsWithRead.filter(h => h.liveRead.outcome === 'correct').length
  const resolvedTells = handsWithRead.filter(h => h.liveRead.outcome === 'correct' || h.liveRead.outcome === 'incorrect').length
  const accuracy = resolvedTells > 0 ? Math.round((correctTells / resolvedTells) * 100) : null

  const exportCSV = () => {
    downloadCSV(
      [CSV_HEADER, ...buildSessionRows(session, hands)],
      `poker-session-${session.startedAt.slice(0, 10)}.csv`
    )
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
        {[['overview','Overview'], ['hands','Hands'], ['reads','Reads'], ['stats','Stats']].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 py-3 text-sm font-semibold capitalize transition-colors
              ${tab === key ? 'text-emerald-400 border-b-2 border-emerald-400' : 'text-gray-500'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="px-4 pt-4">
        {tab === 'overview' && (
          <OverviewTab hands={hands} handsWithRead={handsWithRead} pnl={pnl} accuracy={accuracy} resolvedTells={resolvedTells} correctTells={correctTells} />
        )}
        {tab === 'hands' && (
          <HandsTab hands={hands} deleteHand={deleteHand} updateHand={updateHand} />
        )}
        {tab === 'reads' && (
          <TellsTab handsWithRead={handsWithRead} correctTells={correctTells} resolvedTells={resolvedTells} updateHand={updateHand} deleteHand={deleteHand} />
        )}
        {tab === 'stats' && (
          <StatsTab hands={hands} session={session} pnl={pnl} />
        )}
      </div>
    </div>
  )
}

function OverviewTab({ hands, handsWithRead, pnl, accuracy, resolvedTells, correctTells }) {
  const categoryCounts = handsWithRead.reduce((acc, h) => {
    const cat = h.liveRead.category
    acc[cat] = (acc[cat] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <BigStat label="Total Hands" value={hands.length} />
        <BigStat
          label="Winnings"
          value={pnl === 0 ? '—' : `${pnl > 0 ? '+' : ''}$${Math.abs(pnl)}`}
          valueClass={pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}
        />
        <BigStat label="Reads" value={handsWithRead.length} />
        <BigStat
          label="Read Accuracy"
          value={accuracy !== null ? `${accuracy}%` : '—'}
          sub={resolvedTells > 0 ? `${resolvedTells} resolved` : 'No resolved reads'}
          valueClass={accuracy !== null ? (accuracy >= 60 ? 'text-emerald-400' : 'text-yellow-400') : 'text-gray-500'}
        />
      </div>

      {Object.keys(categoryCounts).length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Reads by Category</h3>
          <div className="space-y-2">
            {Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).map(([cat, count]) => {
              const catHands = handsWithRead.filter(h => h.liveRead.category === cat)
              const catResolved = catHands.filter(h => h.liveRead.outcome === 'correct' || h.liveRead.outcome === 'incorrect')
              const catCorrect = catHands.filter(h => h.liveRead.outcome === 'correct').length
              const catAcc = catResolved.length > 0 ? Math.round((catCorrect / catResolved.length) * 100) : null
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

const OUTCOME_CYCLE = { correct: 'incorrect', incorrect: 'n/a', 'n/a': 'correct' }
const OUTCOME_BADGE = {
  correct:   'bg-emerald-700/60 text-emerald-300',
  incorrect: 'bg-red-800/60 text-red-300',
  'n/a':     'bg-gray-700/60 text-gray-300',
}

function HandsTab({ hands, deleteHand, updateHand }) {
  const [confirmingId, setConfirmingId] = useState(null)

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
                  {resStyle.label}{hasAmount(h.result) && h.amount ? ` $${h.amount}` : ''}
                </span>
                {h.numPlayers > 2 && <span className="text-gray-600 text-xs">{h.numPlayers}-way</span>}
                {h.potSize > 0 && <span className="text-gray-600 text-xs">Pot: ${h.potSize}</span>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {confirmingId === h.id ? (
                  <>
                    <span className="text-gray-400 text-xs">Delete?</span>
                    <button onClick={() => { deleteHand(h.id); setConfirmingId(null) }} className="text-red-400 text-xs font-semibold px-1 active:text-red-300">Yes</button>
                    <button onClick={() => setConfirmingId(null)} className="text-gray-400 text-xs font-semibold px-1 active:text-gray-300">No</button>
                  </>
                ) : (
                  <>
                    <span className="text-gray-600 text-xs">{formatTime(h.timestamp)}</span>
                    <button onClick={() => setConfirmingId(h.id)} className="text-gray-700 active:text-red-400">
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>
            {h.effStack > 0 && (
              <div className="text-gray-600 text-xs mt-1">Eff: ${h.effStack}</div>
            )}
            {h.streetActions && STREET_KEYS.some(s => h.streetActions[s]?.length > 0) && (
              <div className="mt-1.5 space-y-0.5">
                {STREET_KEYS.map(s => {
                  const seq = h.streetActions[s]
                  if (!seq || seq.length === 0) return null
                  const vPositions = (h.villainPositions || [])
                  const getLabel = (actor) => {
                    if (actor === 'H') return 'Hero'
                    if (actor === 'V') return 'Villain'
                    if (actor === h.position) return actor
                    const vIdx = vPositions.indexOf(actor)
                    return vIdx >= 0 && vPositions.length > 1 ? `V${vIdx + 1}(${actor})` : actor
                  }
                  const getColor = (actor) =>
                    (actor === 'H' || actor === h.position) ? 'text-blue-400' : 'text-orange-400'
                  return (
                    <div key={s} className="text-xs text-gray-400">
                      <span className="text-gray-600 font-medium">{STREET_LABELS[s]}: </span>
                      {seq.map((a, i) => (
                        <span key={i}>
                          {i > 0 && <span className="text-gray-700"> → </span>}
                          <span className={getColor(a.actor)}>{getLabel(a.actor)}</span>
                          {' '}{compoundLabel(seq, i)}{a.size ? ` $${a.size}` : ''}
                        </span>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}
            {h.notes && <p className="text-gray-500 text-xs mt-1 italic">{h.notes}</p>}
            {h.liveRead && (
              <div className="mt-2 pt-2 border-t border-gray-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border capitalize ${TELL_CATEGORY_COLOR[h.liveRead.category] || 'bg-gray-700 text-gray-400 border-gray-600'}`}>
                      {h.liveRead.category}
                    </span>
                    <span className="text-gray-300 text-xs">{h.liveRead.finding}</span>
                  </div>
                  <button
                    onClick={() => updateHand(h.id, { liveRead: { ...h.liveRead, outcome: OUTCOME_CYCLE[h.liveRead.outcome] || 'correct' } })}
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg shrink-0 ${OUTCOME_BADGE[h.liveRead.outcome] || OUTCOME_BADGE.correct}`}
                  >
                    {h.liveRead.outcome} ↻
                  </button>
                </div>
                <div className="flex items-center gap-0.5 mt-1">
                  {Array.from({ length: 5 }, (_, i) => (
                    <span key={i} className={`text-xs ${i < h.liveRead.confidence ? 'text-yellow-400' : 'text-gray-700'}`}>★</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function TellsTab({ handsWithRead, correctTells, resolvedTells, updateHand, deleteHand }) {
  const [confirmingId, setConfirmingId] = useState(null)

  const sorted = [...handsWithRead].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

  if (sorted.length === 0) {
    return <div className="text-center py-12 text-gray-600 text-sm">No reads logged yet — add a Live Read when logging a hand</div>
  }

  const accuracy = resolvedTells > 0 ? Math.round((correctTells / resolvedTells) * 100) : null

  return (
    <div className="space-y-3">
      {accuracy !== null && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-gray-400 text-xs">Read Accuracy</span>
          <span className={`text-sm font-bold ${accuracy >= 60 ? 'text-emerald-400' : accuracy >= 40 ? 'text-yellow-400' : 'text-red-400'}`}>
            {accuracy}% <span className="text-gray-600 font-normal">({correctTells}/{resolvedTells})</span>
          </span>
        </div>
      )}
      {sorted.map(h => {
        const r = h.liveRead
        const catColor    = TELL_CATEGORY_COLOR[r.category] || 'bg-gray-700 text-gray-400 border-gray-600'
        const outcomeStyle = OUTCOME_STYLES[r.outcome] || OUTCOME_STYLES.correct
        const posColor    = POSITION_COLORS[h.position] || 'bg-gray-700 text-gray-400 border-gray-600'
        const resStyle    = RESULT_STYLES[h.result] || {}
        return (
          <div key={h.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border capitalize ${catColor}`}>{r.category}</span>
                <span className={`text-xs font-semibold px-1.5 py-0.5 rounded border ${posColor}`}>{h.position}</span>
                <span className={`text-xs font-semibold ${resStyle.text || 'text-gray-400'}`}>
                  {resStyle.label}{hasAmount(h.result) && h.amount ? ` $${h.amount}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {confirmingId === h.id ? (
                  <>
                    <span className="text-gray-400 text-xs">Remove read?</span>
                    <button onClick={() => { updateHand(h.id, { liveRead: null }); setConfirmingId(null) }} className="text-red-400 text-xs font-semibold px-1 active:text-red-300">Yes</button>
                    <button onClick={() => setConfirmingId(null)} className="text-gray-400 text-xs font-semibold px-1 active:text-gray-300">No</button>
                  </>
                ) : (
                  <>
                    <span className="text-gray-600 text-xs">{formatTime(h.timestamp)}</span>
                    <button onClick={() => setConfirmingId(h.id)} className="text-gray-700 active:text-red-400"><Trash2 size={13} /></button>
                  </>
                )}
              </div>
            </div>
            <p className="text-gray-200 text-sm leading-snug">{r.finding}</p>
            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={`text-sm ${i < r.confidence ? 'text-yellow-400' : 'text-gray-700'}`}>★</span>
                ))}
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${outcomeStyle.badge}`}>
                {outcomeStyle.label}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StatsTab({ hands, session, pnl }) {
  if (hands.length === 0) {
    return <div className="text-center py-12 text-gray-600 text-sm">No hands logged yet</div>
  }

  const bbMatch = session.stakes?.match(/\d+\/(\d+)/)
  const bb = bbMatch ? parseInt(bbMatch[1], 10) : null

  const durationMs = session.endedAt
    ? new Date(session.endedAt) - new Date(session.startedAt)
    : null
  const durationHours = durationMs ? durationMs / 3600000 : null

  const perHand = (pnl / hands.length).toFixed(1)
  const perHour = durationHours ? (pnl / durationHours).toFixed(0) : null
  const bbPerHour = (bb && durationHours) ? (pnl / bb / durationHours).toFixed(1) : null

  const resultCounts = { won: 0, lost: 0, chopped: 0, folded: 0 }
  hands.forEach(h => { if (resultCounts[h.result] !== undefined) resultCounts[h.result]++ })

  const streetEnded = { preflop: 0, flop: 0, turn: 0, river: 0 }
  hands.forEach(h => {
    const sa = h.streetActions || {}
    if (sa.river?.length > 0) streetEnded.river++
    else if (sa.turn?.length > 0) streetEnded.turn++
    else if (sa.flop?.length > 0) streetEnded.flop++
    else streetEnded.preflop++
  })

  const positions = {}
  hands.forEach(h => {
    if (!h.position) return
    if (!positions[h.position]) positions[h.position] = { count: 0, pnl: 0, won: 0, lost: 0, folded: 0, chopped: 0 }
    positions[h.position].count++
    if (h.result === 'won'    && h.amount) positions[h.position].pnl += Number(h.amount)
    if ((h.result === 'lost' || h.result === 'folded') && h.amount) positions[h.position].pnl -= Number(h.amount)
    if (h.result === 'won')    positions[h.position].won++
    if (h.result === 'lost')   positions[h.position].lost++
    if (h.result === 'folded') positions[h.position].folded++
    if (h.result === 'chopped') positions[h.position].chopped++
  })

  const potsWithSize = hands.filter(h => h.potSize > 0)
  const avgPot = potsWithSize.length > 0
    ? Math.round(potsWithSize.reduce((s, h) => s + h.potSize, 0) / potsWithSize.length)
    : null
  const wonHands  = hands.filter(h => h.result === 'won'  && h.amount)
  const lostHands = hands.filter(h => h.result === 'lost' && h.amount)
  const biggestWin  = wonHands.length  > 0 ? Math.max(...wonHands.map(h  => Number(h.amount))) : null
  const biggestLoss = lostHands.length > 0 ? Math.max(...lostHands.map(h => Number(h.amount))) : null
  const avgPotWon  = wonHands.filter(h => h.potSize > 0).length  > 0 ? Math.round(wonHands.filter(h => h.potSize > 0).reduce((s, h) => s + h.potSize, 0)  / wonHands.filter(h => h.potSize > 0).length)  : null
  const avgPotLost = lostHands.filter(h => h.potSize > 0).length > 0 ? Math.round(lostHands.filter(h => h.potSize > 0).reduce((s, h) => s + h.potSize, 0) / lostHands.filter(h => h.potSize > 0).length) : null
  const wonWithoutShowdown    = hands.filter(h => h.result === 'won' && !h.wentToShowdown).length
  const wonWithoutShowdownPct = resultCounts.won > 0 ? Math.round((wonWithoutShowdown / resultCounts.won) * 100) : 0

  const wentToShowdown  = hands.filter(h => h.wentToShowdown).length
  const wonAtShowdown   = hands.filter(h => h.wentToShowdown && h.result === 'won').length
  const wtsdPct = hands.length    > 0 ? Math.round((wentToShowdown / hands.length)   * 100) : null
  const wsdPct  = wentToShowdown  > 0 ? Math.round((wonAtShowdown  / wentToShowdown)  * 100) : null

  const bluffAttempts  = hands.filter(h => h.bluffAttempt).length
  const bluffSuccesses = hands.filter(h => h.bluffSuccess).length
  const bluffPct = bluffAttempts > 0 ? Math.round((bluffSuccesses / bluffAttempts) * 100) : null

  const multiway = hands.filter(h => h.numPlayers > 2).length

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <BigStat label="Hands Logged" value={hands.length} />
        <BigStat
          label="Winnings"
          value={pnl === 0 ? '—' : `${pnl > 0 ? '+' : '-'}$${Math.abs(pnl)}`}
          valueClass={pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}
        />
        <BigStat
          label="$/Hand"
          value={`${Number(perHand) >= 0 ? '+' : ''}$${perHand}`}
          valueClass={Number(perHand) >= 0 ? 'text-emerald-400' : 'text-red-400'}
        />
        {perHour !== null && (
          <BigStat
            label="$/Hour"
            value={`${Number(perHour) >= 0 ? '+' : ''}$${perHour}`}
            valueClass={Number(perHour) >= 0 ? 'text-emerald-400' : 'text-red-400'}
          />
        )}
        {bbPerHour !== null && (
          <BigStat
            label="BB/Hour"
            value={`${Number(bbPerHour) >= 0 ? '+' : ''}${bbPerHour}`}
            valueClass={Number(bbPerHour) >= 0 ? 'text-emerald-400' : 'text-red-400'}
          />
        )}
        {avgPot     !== null && <BigStat label="Avg Pot"      value={`$${avgPot}`} />}
        {biggestWin  !== null && <BigStat label="Biggest Win"  value={`+$${biggestWin}`}  valueClass="text-emerald-400" />}
        {biggestLoss !== null && <BigStat label="Biggest Loss" value={`-$${biggestLoss}`} valueClass="text-red-400" />}
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Results</h3>
        {[{ key: 'won', label: 'Won', color: 'bg-emerald-500', text: 'text-emerald-400' },
          { key: 'lost', label: 'Lost', color: 'bg-red-500', text: 'text-red-400' },
          { key: 'chopped', label: 'Chop', color: 'bg-yellow-500', text: 'text-yellow-400' },
          { key: 'folded', label: 'Fold', color: 'bg-gray-600', text: 'text-gray-400' },
        ].map(({ key, label, color, text }) => {
          const count = resultCounts[key]
          if (count === 0) return null
          const pct = Math.round((count / hands.length) * 100)
          return (
            <div key={key} className="flex items-center gap-3 mb-2">
              <span className={`text-xs font-semibold w-8 ${text}`}>{label}</span>
              <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
              </div>
              <span className="text-gray-400 text-xs w-16 text-right">{count} ({pct}%)</span>
            </div>
          )
        })}
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Street Frequency</h3>
        {[{ key: 'preflop', label: 'Pre' },
          { key: 'flop', label: 'Flop' },
          { key: 'turn', label: 'Turn' },
          { key: 'river', label: 'River' },
        ].map(({ key, label }) => {
          const count = streetEnded[key]
          const pct   = Math.round((count / hands.length) * 100)
          return (
            <div key={key} className="flex items-center gap-3 mb-2">
              <span className="text-xs text-gray-500 font-medium w-8">{label}</span>
              <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-gray-400 text-xs w-16 text-right">{count} ({pct}%)</span>
            </div>
          )
        })}
      </div>

      {Object.keys(positions).length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Position Breakdown</h3>
          {Object.entries(positions).sort((a, b) => b[1].count - a[1].count).map(([pos, data]) => (
            <div key={pos} className="mb-3 last:mb-0">
              <div className="flex items-center gap-3 mb-1">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded border min-w-[38px] text-center ${POSITION_COLORS[pos] || 'bg-gray-700 text-gray-400 border-gray-600'}`}>{pos}</span>
                <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-600 rounded-full" style={{ width: `${(data.count / hands.length) * 100}%` }} />
                </div>
                <span className="text-gray-400 text-xs w-5 text-right">{data.count}</span>
                <span className={`text-xs font-semibold w-16 text-right ${data.pnl > 0 ? 'text-emerald-400' : data.pnl < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                  {data.pnl !== 0 ? `${data.pnl > 0 ? '+' : ''}$${data.pnl}` : '—'}
                </span>
              </div>
              <div className="ml-[46px] flex gap-3 text-[11px]">
                {data.won    > 0 && <span className="text-emerald-500">{data.won}W</span>}
                {data.lost   > 0 && <span className="text-red-500">{data.lost}L</span>}
                {data.folded > 0 && <span className="text-gray-500">{data.folded}F</span>}
                {data.chopped > 0 && <span className="text-yellow-500">{data.chopped}C</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {(wentToShowdown > 0 || bluffAttempts > 0) && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Showdown & Bluffs</h3>
          <div className="space-y-2">
            {wtsdPct !== null && (
              <div className="flex items-center justify-between">
                <span className="text-gray-400 text-xs">WTSD%</span>
                <span className="text-white text-sm font-semibold">{wtsdPct}% <span className="text-gray-600 font-normal">({wentToShowdown}/{hands.length})</span></span>
              </div>
            )}
            {wsdPct !== null && (
              <div className="flex items-center justify-between">
                <span className="text-gray-400 text-xs">W$SD%</span>
                <span className={`text-sm font-semibold ${wsdPct >= 50 ? 'text-emerald-400' : 'text-red-400'}`}>{wsdPct}% <span className="text-gray-600 font-normal">({wonAtShowdown}/{wentToShowdown})</span></span>
              </div>
            )}
            {bluffAttempts > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-gray-400 text-xs">Bluff Success</span>
                <span className={`text-sm font-semibold ${bluffPct >= 50 ? 'text-emerald-400' : 'text-yellow-400'}`}>{bluffPct}% <span className="text-gray-600 font-normal">({bluffSuccesses}/{bluffAttempts})</span></span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Pot Outcomes</h3>
        <div className="space-y-2">
          {avgPotWon !== null && (
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-xs">Avg Pot Won</span>
              <span className="text-emerald-400 text-sm font-semibold">${avgPotWon}</span>
            </div>
          )}
          {avgPotLost !== null && (
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-xs">Avg Pot Lost</span>
              <span className="text-red-400 text-sm font-semibold">${avgPotLost}</span>
            </div>
          )}
          {resultCounts.won > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-xs">Won Without Showdown</span>
              <span className="text-white text-sm font-semibold">{wonWithoutShowdown} <span className="text-gray-600 font-normal">({wonWithoutShowdownPct}%)</span></span>
            </div>
          )}
          {wentToShowdown > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-xs">Won at Showdown</span>
              <span className={`text-sm font-semibold ${wonAtShowdown / wentToShowdown >= 0.5 ? 'text-emerald-400' : 'text-red-400'}`}>{wonAtShowdown} <span className="text-gray-600 font-normal">({Math.round((wonAtShowdown / wentToShowdown) * 100)}%)</span></span>
            </div>
          )}
        </div>
      </div>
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
