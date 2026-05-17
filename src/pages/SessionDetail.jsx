import { useState } from 'react'
import { ChevronLeft, Download, Trash2 } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { POSITION_COLORS, RESULT_STYLES, TELL_CATEGORY_COLOR, OUTCOME_STYLES } from '../constants/gameConstants.js'
import { compoundLabel, formatStreetSeq, impliedSize } from '../utils/pokerUtils.js'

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
    const fmtCard  = c => c ? `${c.rank}${c.suit}` : ''
    const fmtCards = arr => (arr || []).map(fmtCard).join(' ')
    const q        = s => `"${(s || '').toString().replace(/"/g, '""')}"`

    // Result helpers
    const handWon      = r => r === 'won' || r === 'bluff-success' || r === 'chopped'
    const handLost     = r => r === 'lost' || r === 'bluff-fail' || r === 'folded'
    const isBluff      = r => r === 'bluff-success' || r === 'bluff-fail'
    const bluffSuccess = r => r === 'bluff-success'
    const wentShowdown = r => r === 'won' || r === 'lost' || r === 'chopped'

    const stakeParts = (session.stakes || '').split('/').map(Number)
    const bb         = stakeParts[1] || 0

    const heroSeq = (actions, heroPos, opts) =>
      actions
        .filter(a => a.actor === heroPos)
        .map(a => {
          const i  = actions.indexOf(a)
          const sz = impliedSize(actions, i, opts)
          return `${compoundLabel(actions, i)}${sz ? ` ${sz}` : ''}`
        })
        .join(' ')
    const villainSeq = (actions, heroPos, opts) =>
      actions
        .filter(a => a.actor !== heroPos)
        .map(a => {
          const i  = actions.indexOf(a)
          const sz = impliedSize(actions, i, opts)
          return `${a.actor}:${compoundLabel(actions, i)}${sz ? ` ${sz}` : ''}`
        })
        .join(' ')

    // HERO_LINE: summarise hero's action across all streets as a compact line
    const heroLine = (sa, pos) => {
      const STREETS = ['preflop', 'flop', 'turn', 'river']
      return STREETS.map(s => {
        const acts = (sa[s] || []).filter(a => a.actor === pos)
        if (!acts.length) return null
        return acts.map(a => compoundLabel(sa[s], sa[s].indexOf(a))).join('-')
      }).filter(Boolean).join(' / ')
    }

    // BOARD_TEXTURE: derive from flop cards automatically
    // dynamic = many cards above the board can shift the nuts (e.g. J83r — 9,T,Q,K,A all change best hand)
    const boardTexture = (flop) => {
      if (!flop || flop.length < 3) return ''
      const ranks = flop.map(c => c.rank)
      const suits = flop.map(c => c.suit)
      const rankOrder = ['2','3','4','5','6','7','8','9','T','J','Q','K','A']
      const rankNums  = ranks.map(r => rankOrder.indexOf(r)).sort((a, b) => a - b)

      const isPaired    = new Set(ranks).size < 3
      const isMonotone  = new Set(suits).size === 1
      const suitedTwo   = suits[0] === suits[1] || suits[1] === suits[2] || suits[0] === suits[2]
      const gaps        = [rankNums[1] - rankNums[0], rankNums[2] - rankNums[1]]
      const maxGap      = Math.max(...gaps)
      const connected   = maxGap <= 2  // straight draw possible
      const highRank    = rankNums[2]   // index of highest card (0=2 ... 12=A)
      // cards strictly above the highest board card that could be overcards / change nuts
      const overcardsAbove = 12 - highRank  // e.g. J=9 → 12-9=3 (Q,K,A above)
      const manyAbove   = overcardsAbove >= 3

      if (isPaired) return 'paired'
      if (isMonotone || (connected && suitedTwo)) return 'wet'
      // dynamic: a flush draw OR straight draw OR many high overcards can shift nuts
      if (suitedTwo || connected || manyAbove) return 'dynamic'
      return 'dry'
    }

    const STREETS = ['preflop', 'flop', 'turn', 'river']

    // SESSION_HAND_NUM: sort hands by timestamp, assign 1-based index
    const sortedHandIds = [...hands]
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .map(h => h.id)

    const header = [
      'ROOM', 'STAKES',
      'HAND #',
      'DATE', 'TIME',
      'HERO', 'VILLAIN',
      'HERO_POS', 'VILLAIN_POS', 'EFF_STACK', 'PLAYERS',
      'SEQ_PREFLOP',
      'FLOP_BOARD', 'BOARD_TEXTURE', 'SEQ_FLOP',
      'TURN_BOARD', 'SEQ_TURN',
      'RIVER_BOARD', 'SEQ_RIVER',
      'RESULT',
      'WINNINGS',
      'WIN', 'LOSS', 'CHOP',
      'BLUFF_ATTEMPT', 'BLUFF_SUCCESS',
      'WENT_TO_SHOWDOWN',
      'NOTES',
      'HERO_LINE',
      'HERO_PREFLOP', 'HERO_FLOP', 'HERO_TURN', 'HERO_RIVER',
      'VILLAIN_PREFLOP', 'VILLAIN_FLOP', 'VILLAIN_TURN', 'VILLAIN_RIVER',
      'POT_TOTAL', 'MAIN_POT', 'SIDE_POTS',
      'TELL_CATEGORY', 'TELL_FINDING', 'TELL_CONFIDENCE', 'TELL_OUTCOME',
    ]

    const rows = [header]

    hands.forEach(h => {
      const sa   = h.streetActions || {}
      const lr   = h.liveRead      || {}
      const bc   = h.boardCards    || {}
      const r    = h.result        || ''
      const amt  = Number(h.amount) || 0
      const pos  = h.position      || ''
      const handNum = sortedHandIds.indexOf(h.id) + 1
      const nz   = v => (v === 0 || v == null || v === '') ? '' : v
      const pnl  = amt > 0 ? (handWon(r) ? amt : handLost(r) ? -amt : '') : ''

      rows.push([
        q(session.venue  || ''),
        q(session.stakes || ''),
        handNum,
        new Date(h.timestamp).toLocaleDateString([], { year: 'numeric', month: '2-digit', day: '2-digit' }),
        formatTime(h.timestamp),
        fmtCards(h.heroCards),
        fmtCards(h.villainCards),
        pos,
        (h.villainPositions || []).join(' '),
        nz(h.effStack),
        h.numPlayers,
        q(formatStreetSeq(sa.preflop || [], pos, { isPreflop: true, bb })),
        fmtCards(bc.flop), boardTexture(bc.flop), q(formatStreetSeq(sa.flop  || [], pos)),
        fmtCard(bc.turn?.[0]),  q(formatStreetSeq(sa.turn  || [], pos)),
        fmtCard(bc.river?.[0]), q(formatStreetSeq(sa.river || [], pos)),
        r,
        pnl,
        r ? (handWon(r)      ? 1 : 0) : '',
        r ? (handLost(r)     ? 1 : 0) : '',
        r ? (r === 'chopped' ? 1 : 0) : '',
        r ? (isBluff(r)      ? 1 : 0) : '',
        isBluff(r) ? (bluffSuccess(r) ? 1 : 0) : '',
        r ? (wentShowdown(r) ? 1 : 0) : '',
        q(h.notes),
        q(heroLine(sa, pos)),
        ...STREETS.map(s => q(heroSeq(sa[s] || [], pos, { isPreflop: s === 'preflop', bb }))),
        ...STREETS.map(s => q(villainSeq(sa[s] || [], pos, { isPreflop: s === 'preflop', bb }))),
        nz(h.potSize),
        nz(h.mainPot ?? h.potSize),
        q((h.sidePots || []).filter(p => p > 0).join(' | ')),
        lr.category   || '',
        q(lr.finding),
        lr.confidence || '',
        lr.outcome    || '',
      ])
    })

    const csv  = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `poker-session-${session.startedAt.slice(0, 10)}.csv`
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
          <OverviewTab hands={hands} handsWithRead={handsWithRead} pnl={pnl} accuracy={accuracy} resolvedTells={resolvedTells} correctTells={correctTells} />
        )}
        {tab === 'hands' && (
          <HandsTab hands={hands} deleteHand={deleteHand} updateHand={updateHand} />
        )}
        {tab === 'tells' && (
          <TellsTab tells={tells} updateTell={updateTell} deleteTell={deleteTell} />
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
          label="P&L"
          value={pnl === 0 ? '—' : `${pnl > 0 ? '+' : ''}$${Math.abs(pnl)}`}
          valueClass={pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}
        />
        <BigStat label="Live Reads" value={handsWithRead.length} />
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

function TellsTab({ tells, updateTell, deleteTell }) {
  const sorted = [...tells].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  if (sorted.length === 0) {
    return <div className="text-center py-12 text-gray-600 text-sm">No tells logged yet</div>
  }

  const cycleOutcome = (tell) => {
    updateTell(tell.id, { outcome: OUTCOME_CYCLE[tell.outcome] || 'correct' })
  }

  return (
    <div className="space-y-2">
      {sorted.map(t => {
        const catColor = TELL_CATEGORY_COLOR[t.tellCategory] || 'bg-gray-700 text-gray-400 border-gray-600'
        const outcomeStyle = OUTCOME_STYLES[t.outcome] || OUTCOME_STYLES.correct
        return (
          <div key={t.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border capitalize ${catColor}`}>
                  {t.tellCategory}
                </span>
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
