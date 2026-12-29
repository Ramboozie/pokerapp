// Shared CSV-export helpers. Used for per-session and combined (all-sessions) exports.
import { compoundLabel, formatStreetSeq, impliedSize } from './pokerUtils.js'
import { sortKeySpots } from './keySpots.js'
import { saveTextFile } from './fileExport.js'

const STREETS = ['preflop', 'flop', 'turn', 'river']

export const CSV_HEADER = [
  'ROOM', 'STAKES', 'GAME_STYLE', 'SESSION_NOTES', 'SESSION_END_NOTES',
  'HAND #',
  'DATE', 'TIME',
  'HERO', 'VILLAIN', 'VILLAIN_HANDS',
  'HERO_POS', 'VILLAIN_POS', 'EFF_STACK', 'PLAYERS', 'PLAYERS_DEALT', 'STRADDLE_POS', 'STRADDLE_AMT',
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
  'HERO_LINE', 'KEY_SPOTS',
  'HERO_PREFLOP', 'HERO_FLOP', 'HERO_TURN', 'HERO_RIVER',
  'VILLAIN_PREFLOP', 'VILLAIN_FLOP', 'VILLAIN_TURN', 'VILLAIN_RIVER',
  'POT_TOTAL', 'MAIN_POT', 'SIDE_POTS',
  'TELL_CATEGORY', 'TELL_FINDING', 'TELL_CONFIDENCE', 'TELL_OUTCOME',
]

const fmtCard  = c => c ? `${c.rank}${c.suit || '?'}` : ''
const fmtCards = arr => (arr || []).map(fmtCard).join(' ')
const q        = s => `"${(s || '').toString().replace(/"/g, '""')}"`
const nz       = v => (v === 0 || v == null || v === '') ? '' : v

const handWon      = r => r === 'won' || r === 'bluff-success' || r === 'chopped'
const handLost    = r => r === 'lost' || r === 'bluff-fail' || r === 'folded'
const isBluff      = r => r === 'bluff-success' || r === 'bluff-fail'
const bluffSuccess = r => r === 'bluff-success'
const wentShowdown = r => r === 'won' || r === 'lost' || r === 'chopped'

// Fixed formats (not the phone's regional settings) so CSVs from any device line up: 2026-12-12 and 14:05.
const pad2 = n => String(n).padStart(2, '0')
export const formatDateISO = iso => { const d = new Date(iso); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` }
const formatTime = iso => { const d = new Date(iso); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}` }

function boardTexture(flop) {
  if (!flop || flop.length < 3) return ''
  const ranks = flop.map(c => c.rank)
  const suits = flop.map(c => c.suit)
  const rankOrder = ['2','3','4','5','6','7','8','9','T','J','Q','K','A']
  const rankNums  = ranks.map(r => rankOrder.indexOf(r)).sort((a, b) => a - b)
  const isPaired   = new Set(ranks).size < 3
  const isMonotone = new Set(suits).size === 1
  const suitedTwo  = suits[0] === suits[1] || suits[1] === suits[2] || suits[0] === suits[2]
  const gaps       = [rankNums[1] - rankNums[0], rankNums[2] - rankNums[1]]
  const connected  = Math.max(...gaps) <= 2
  const manyAbove  = (12 - rankNums[2]) >= 3
  if (isPaired) return 'paired'
  if (isMonotone || (connected && suitedTwo)) return 'wet'
  if (suitedTwo || connected || manyAbove) return 'dynamic'
  return 'dry'
}

function heroLine(sa, pos) {
  return STREETS.map(s => {
    const acts = (sa[s] || []).filter(a => a.actor === pos)
    if (!acts.length) return null
    return acts.map(a => compoundLabel(sa[s], sa[s].indexOf(a))).join('-')
  }).filter(Boolean).join(' / ')
}

function heroSeq(actions, heroPos, opts) {
  return actions
    .filter(a => a.actor === heroPos)
    .map(a => {
      const i  = actions.indexOf(a)
      const sz = impliedSize(actions, i, opts)
      return `${compoundLabel(actions, i)}${sz ? ` ${sz}` : ''}`
    })
    .join(' ')
}

function villainSeq(actions, heroPos, opts) {
  return actions
    .filter(a => a.actor !== heroPos)
    .map(a => {
      const i  = actions.indexOf(a)
      const sz = impliedSize(actions, i, opts)
      return `${a.actor}:${compoundLabel(actions, i)}${sz ? ` ${sz}` : ''}`
    })
    .join(' ')
}

// Starred actions as text, e.g. "river BB:call 120 | turn BTN:bet 60".
function keySpotText(sa, keySpots, bb) {
  return sortKeySpots(keySpots)
    .map(({ street, index }) => {
      const acts = sa[street] || []
      const a = acts[index]
      if (!a) return null
      const sz = impliedSize(acts, index, { isPreflop: street === 'preflop', bb })
      return `${street} ${a.actor}:${compoundLabel(acts, index)}${sz ? ` ${sz}` : ''}`
    })
    .filter(Boolean)
    .join(' | ')
}

// Builds CSV rows (excluding header) for a single session's hands.
export function buildSessionRows(session, hands) {
  const stakeParts = (session.stakes || '').split('/').map(Number)
  const bb = stakeParts[1] || 0

  const sortedHandIds = [...hands]
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .map(h => h.id)

  return hands.map(h => {
    const sa  = h.streetActions || {}
    const lr  = h.liveRead      || {}
    const bc  = h.boardCards    || {}
    const r   = h.result        || ''
    const amt = Number(h.amount) || 0
    const pos = h.position      || ''
    const handNum = sortedHandIds.indexOf(h.id) + 1
    const pnl = amt > 0 ? (handWon(r) ? amt : handLost(r) ? -amt : '') : ''

    return [
      q(session.venue    || ''),
      q(session.stakes   || ''),
      q((session.gameStyle || []).join(' / ')),
      q(session.notes    || ''),
      q(session.endNotes || ''),
      handNum,
      formatDateISO(h.timestamp),
      formatTime(h.timestamp),
      fmtCards(h.heroCards),
      fmtCards(h.villainCards),
      q(Object.entries(h.villainHands || {}).filter(([, c]) => c?.length).map(([pos, c]) => `${pos}:${fmtCards(c)}`).join(' | ')),
      pos,
      (h.villainPositions || []).join(' '),
      nz(h.effStack),
      h.numPlayers,
      nz(h.playersDealt),
      h.straddle?.seat || '',
      nz(h.straddle?.amount),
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
      q(keySpotText(sa, h.keySpots, bb)),
      ...STREETS.map(s => q(heroSeq(sa[s] || [], pos, { isPreflop: s === 'preflop', bb }))),
      ...STREETS.map(s => q(villainSeq(sa[s] || [], pos, { isPreflop: s === 'preflop', bb }))),
      nz(h.potSize),
      nz(h.mainPot ?? h.potSize),
      q((h.sidePots || []).filter(p => p > 0).join(' | ')),
      lr.category   || '',
      q(lr.finding),
      lr.confidence || '',
      lr.outcome    || '',
    ]
  })
}

// Saves the CSV: share sheet on phones, normal download elsewhere. Resolves to 'shared' | 'downloaded' | 'cancelled'.
export function downloadCSV(rows, filename) {
  return saveTextFile(filename, 'text/csv', rows.map(r => r.join(',')).join('\n'))
}
