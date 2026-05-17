import { writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

const q = s => `"${(s || '').toString().replace(/"/g, '""')}"`
const fmtCard  = c => c ? `${c.rank}${c.suit}` : ''
const fmtCards = arr => (arr || []).map(fmtCard).join(' ')

const handWon      = r => r === 'won' || r === 'bluff-success' || r === 'chopped'
const handLost     = r => r === 'lost' || r === 'bluff-fail' || r === 'folded'
const isBluff      = r => r === 'bluff-success' || r === 'bluff-fail'
const bluffSuccess = r => r === 'bluff-success'
const wentShowdown = r => r === 'won' || r === 'lost' || r === 'chopped'

const impliedSize = (actions, idx, { isPreflop, bb } = {}) => {
  const a = actions[idx]
  if (!a) return null
  if (a.size) return a.size
  if (a.type === 'call') {
    for (let i = idx - 1; i >= 0; i--) {
      const p = actions[i]
      if ((p.type === 'bet' || p.type === 'raise' || p.type === 'allin') && p.size) return p.size
    }
    return isPreflop && bb ? bb : null
  }
  if (a.type === 'check' && isPreflop && a.actor === 'BB' && bb) return bb
  return null
}

const labelFor = (actions, idx) => {
  const a = actions[idx]
  if (a.type === 'allin') return 'allin'
  if (a.type === 'raise') {
    const rc = actions.slice(0, idx + 1).filter(x => x.type === 'raise').length
    return rc === 1 ? 'raise' : `${rc + 1}-bet`
  }
  return a.type
}

const heroSeq = (actions, heroPos, opts) =>
  actions
    .filter(a => a.actor === heroPos)
    .map(a => {
      const i  = actions.indexOf(a)
      const sz = impliedSize(actions, i, opts)
      return `${labelFor(actions, i)}${sz ? ` ${sz}` : ''}`
    })
    .join(' ')

const villainSeq = (actions, heroPos, opts) =>
  actions
    .filter(a => a.actor !== heroPos)
    .map(a => {
      const i  = actions.indexOf(a)
      const sz = impliedSize(actions, i, opts)
      return `${a.actor}:${labelFor(actions, i)}${sz ? ` ${sz}` : ''}`
    })
    .join(' ')

const session = {
  venue: 'Lucky Ace Casino',
  stakes: '1/2',
  gameType: 'NLH',
  startedAt: '2026-03-15T19:00:00.000Z',
}

const hands = [
  {
    timestamp: '2026-03-15T19:12:00.000Z',
    position: 'BTN', villainPositions: ['BB'],
    effStack: 300, numPlayers: 2,
    heroCards: [{rank:'A',suit:'s'},{rank:'K',suit:'h'}],
    villainCards: [],
    boardCards: { flop: [{rank:'A',suit:'h'},{rank:'7',suit:'d'},{rank:'2',suit:'c'}], turn: [{rank:'K',suit:'d'}], river: [{rank:'3',suit:'s'}] },
    streetActions: {
      preflop: [{actor:'BTN',type:'raise',size:6},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:8},{actor:'BB',type:'call',size:null}],
      turn:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:20},{actor:'BB',type:'fold',size:null}],
      river:   [],
    },
    result: 'won', amount: 34, notes: 'Villain called flop, folded turn to double barrel',
    potSize: 34, mainPot: 34, sidePots: [],
    liveRead: { category: 'betting', finding: 'Villain check-called flop with weak hand, folded to pressure', confidence: 4, outcome: 'accurate' },
  },
  {
    timestamp: '2026-03-15T19:28:00.000Z',
    position: 'CO', villainPositions: ['BTN', 'BB'],
    effStack: 280, numPlayers: 3,
    heroCards: [{rank:'Q',suit:'h'},{rank:'J',suit:'h'}],
    villainCards: [],
    boardCards: { flop: [{rank:'T',suit:'h'},{rank:'9',suit:'d'},{rank:'2',suit:'h'}], turn: [{rank:'K',suit:'h'}], river: [{rank:'5',suit:'c'}] },
    streetActions: {
      preflop: [{actor:'CO',type:'raise',size:7},{actor:'BTN',type:'call',size:null},{actor:'BB',type:'fold',size:null}],
      flop:    [{actor:'CO',type:'bet',size:12},{actor:'BTN',type:'call',size:null}],
      turn:    [{actor:'CO',type:'bet',size:30},{actor:'BTN',type:'raise',size:80},{actor:'CO',type:'call',size:null}],
      river:   [{actor:'CO',type:'check'},{actor:'BTN',type:'bet',size:60},{actor:'CO',type:'call',size:null}],
    },
    result: 'won', amount: 190, notes: 'Flopped open-ended flush draw, turned nut flush',
    potSize: 190, mainPot: 190, sidePots: [],
    liveRead: null,
  },
  {
    timestamp: '2026-03-15T19:45:00.000Z',
    position: 'BB', villainPositions: ['BTN'],
    effStack: 250, numPlayers: 2,
    heroCards: [{rank:'7',suit:'s'},{rank:'7',suit:'c'}],
    villainCards: [{rank:'A',suit:'d'},{rank:'K',suit:'c'}],
    boardCards: { flop: [{rank:'A',suit:'s'},{rank:'9',suit:'h'},{rank:'3',suit:'d'}], turn: [{rank:'2',suit:'c'}], river: [{rank:'J',suit:'s'}] },
    streetActions: {
      preflop: [{actor:'BTN',type:'raise',size:6},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:9},{actor:'BB',type:'call',size:null}],
      turn:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:22},{actor:'BB',type:'call',size:null}],
      river:   [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:50},{actor:'BB',type:'call',size:null}],
    },
    result: 'lost', amount: 87, notes: 'Called down with pocket sevens, villain had top pair top kicker',
    potSize: 174, mainPot: 174, sidePots: [],
    liveRead: { category: 'sizing', finding: 'Villain bet sizing consistent across streets — likely value', confidence: 3, outcome: 'accurate' },
  },
  {
    timestamp: '2026-03-15T20:01:00.000Z',
    position: 'SB', villainPositions: ['BB'],
    effStack: 320, numPlayers: 2,
    heroCards: [{rank:'K',suit:'c'},{rank:'Q',suit:'d'}],
    villainCards: [],
    boardCards: { flop: [{rank:'J',suit:'c'},{rank:'8',suit:'h'},{rank:'4',suit:'c'}], turn: [{rank:'2',suit:'d'}], river: [] },
    streetActions: {
      preflop: [{actor:'SB',type:'raise',size:6},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'SB',type:'bet',size:8},{actor:'BB',type:'raise',size:22},{actor:'SB',type:'fold',size:null}],
      turn:    [],
      river:   [],
    },
    result: 'folded', amount: 14, notes: 'C-bet got check-raised, gave up with no pair no draw',
    potSize: 44, mainPot: 44, sidePots: [],
    liveRead: null,
  },
  {
    timestamp: '2026-03-15T20:18:00.000Z',
    position: 'BTN', villainPositions: ['BB'],
    effStack: 310, numPlayers: 2,
    heroCards: [{rank:'5',suit:'d'},{rank:'4',suit:'d'}],
    villainCards: [],
    boardCards: { flop: [{rank:'K',suit:'s'},{rank:'9',suit:'h'},{rank:'2',suit:'d'}], turn: [{rank:'T',suit:'c'}], river: [{rank:'6',suit:'h'}] },
    streetActions: {
      preflop: [{actor:'BTN',type:'raise',size:5},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:6},{actor:'BB',type:'call',size:null}],
      turn:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:16},{actor:'BB',type:'fold',size:null}],
      river:   [],
    },
    result: 'bluff-success', amount: 28, notes: 'Pure bluff, villain check-folded turn',
    potSize: 28, mainPot: 28, sidePots: [],
    liveRead: { category: 'timing', finding: 'Quick check on turn = weakness, good spot to fire', confidence: 5, outcome: 'accurate' },
  },
  {
    timestamp: '2026-03-15T20:35:00.000Z',
    position: 'HJ', villainPositions: ['BTN', 'BB', 'SB'],
    effStack: 400, numPlayers: 4,
    heroCards: [{rank:'A',suit:'h'},{rank:'A',suit:'d'}],
    villainCards: [],
    boardCards: { flop: [{rank:'8',suit:'s'},{rank:'6',suit:'h'},{rank:'3',suit:'c'}], turn: [{rank:'5',suit:'d'}], river: [{rank:'J',suit:'s'}] },
    streetActions: {
      preflop: [{actor:'HJ',type:'raise',size:8},{actor:'BTN',type:'call',size:null},{actor:'SB',type:'fold',size:null},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'HJ',type:'bet',size:18},{actor:'BTN',type:'fold',size:null},{actor:'BB',type:'call',size:null}],
      turn:    [{actor:'BB',type:'check'},{actor:'HJ',type:'bet',size:40},{actor:'BB',type:'call',size:null}],
      river:   [{actor:'BB',type:'check'},{actor:'HJ',type:'bet',size:70},{actor:'BB',type:'fold',size:null}],
    },
    result: 'won', amount: 146, notes: 'Pocket aces held up, value bet all three streets',
    potSize: 146, mainPot: 146, sidePots: [],
    liveRead: null,
  },
  {
    timestamp: '2026-03-15T20:52:00.000Z',
    position: 'BB', villainPositions: ['CO'],
    effStack: 200, numPlayers: 2,
    heroCards: [{rank:'9',suit:'s'},{rank:'8',suit:'s'}],
    villainCards: [{rank:'K',suit:'h'},{rank:'K',suit:'d'}],
    boardCards: { flop: [{rank:'K',suit:'s'},{rank:'7',suit:'h'},{rank:'6',suit:'c'}], turn: [{rank:'T',suit:'s'}], river: [{rank:'5',suit:'d'}] },
    streetActions: {
      preflop: [{actor:'CO',type:'raise',size:6},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'CO',type:'bet',size:8},{actor:'BB',type:'raise',size:24},{actor:'CO',type:'call',size:null}],
      turn:    [{actor:'BB',type:'allin',size:170},{actor:'CO',type:'call',size:null}],
      river:   [],
    },
    result: 'lost', amount: 200, notes: 'Shoved straight + flush draw on turn, villain had flopped top set',
    potSize: 400, mainPot: 400, sidePots: [],
    liveRead: { category: 'physical', finding: 'Villain looked relaxed after calling flop raise — likely strong', confidence: 4, outcome: 'accurate' },
  },
  {
    timestamp: '2026-03-15T21:10:00.000Z',
    position: 'CO', villainPositions: ['BTN'],
    effStack: 350, numPlayers: 2,
    heroCards: [{rank:'A',suit:'c'},{rank:'5',suit:'c'}],
    villainCards: [],
    boardCards: { flop: [{rank:'Q',suit:'c'},{rank:'8',suit:'c'},{rank:'3',suit:'h'}], turn: [{rank:'2',suit:'d'}], river: [{rank:'J',suit:'c'}] },
    streetActions: {
      preflop: [{actor:'CO',type:'raise',size:6},{actor:'BTN',type:'call',size:null}],
      flop:    [{actor:'CO',type:'bet',size:8},{actor:'BTN',type:'call',size:null}],
      turn:    [{actor:'CO',type:'check'},{actor:'BTN',type:'check'}],
      river:   [{actor:'CO',type:'bet',size:25},{actor:'BTN',type:'call',size:null}],
    },
    result: 'bluff-success', amount: 50, notes: 'Backdoor nut flush got there, river bet called but villain mucked',
    potSize: 50, mainPot: 50, sidePots: [],
    liveRead: null,
  },
  {
    timestamp: '2026-03-15T21:28:00.000Z',
    position: 'UTG', villainPositions: ['CO', 'BTN'],
    effStack: 280, numPlayers: 3,
    heroCards: [{rank:'J',suit:'d'},{rank:'T',suit:'d'}],
    villainCards: [],
    boardCards: { flop: [{rank:'J',suit:'s'},{rank:'T',suit:'c'},{rank:'4',suit:'h'}], turn: [{rank:'8',suit:'d'}], river: [{rank:'A',suit:'s'}] },
    streetActions: {
      preflop: [{actor:'UTG',type:'raise',size:7},{actor:'CO',type:'call',size:null},{actor:'BTN',type:'fold',size:null}],
      flop:    [{actor:'UTG',type:'bet',size:12},{actor:'CO',type:'raise',size:32},{actor:'UTG',type:'call',size:null}],
      turn:    [{actor:'UTG',type:'check'},{actor:'CO',type:'bet',size:50},{actor:'UTG',type:'call',size:null}],
      river:   [{actor:'UTG',type:'check'},{actor:'CO',type:'bet',size:80},{actor:'UTG',type:'call',size:null}],
    },
    result: 'won', amount: 246, notes: 'Flopped two pair, river ace paired board but still best hand',
    potSize: 246, mainPot: 246, sidePots: [],
    liveRead: { category: 'betting', finding: 'CO raise on flop looked like semi-bluff with straight draw', confidence: 3, outcome: 'inaccurate' },
  },
  {
    timestamp: '2026-03-15T21:45:00.000Z',
    position: 'BTN', villainPositions: ['SB', 'BB'],
    effStack: 500, numPlayers: 3,
    heroCards: [{rank:'T',suit:'h'},{rank:'9',suit:'h'}],
    villainCards: [],
    boardCards: { flop: [{rank:'8',suit:'h'},{rank:'7',suit:'h'},{rank:'2',suit:'s'}], turn: [{rank:'K',suit:'c'}], river: [{rank:'3',suit:'d'}] },
    streetActions: {
      preflop: [{actor:'BTN',type:'raise',size:8},{actor:'SB',type:'fold',size:null},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:10},{actor:'BB',type:'raise',size:30},{actor:'BTN',type:'call',size:null}],
      turn:    [{actor:'BB',type:'bet',size:55},{actor:'BTN',type:'fold',size:null}],
      river:   [],
    },
    result: 'bluff-fail', amount: 46, notes: 'Flopped straight flush draw, called raise, gave up turn when draw missed',
    potSize: 111, mainPot: 111, sidePots: [],
    liveRead: { category: 'betting', finding: 'BB flop check-raise + turn lead = strong two pair or set', confidence: 4, outcome: 'accurate' },
  },
  // 3-way all-in creating a side pot
  // SB short-stacked goes all-in; main pot capped at SB's contribution, side pot between hero and BB
  {
    timestamp: '2026-03-15T22:02:00.000Z',
    position: 'BTN', villainPositions: ['SB', 'BB'],
    effStack: 60, numPlayers: 3,
    heroCards: [{rank:'A',suit:'h'},{rank:'A',suit:'c'}],
    villainCards: [{rank:'K',suit:'s'},{rank:'K',suit:'c'}],
    boardCards: { flop: [{rank:'Q',suit:'h'},{rank:'7',suit:'d'},{rank:'2',suit:'s'}], turn: [{rank:'4',suit:'c'}], river: [{rank:'9',suit:'h'}] },
    streetActions: {
      preflop: [{actor:'BTN',type:'raise',size:10},{actor:'SB',type:'call',size:null},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:20},{actor:'SB',type:'allin',size:60},{actor:'BB',type:'call',size:null},{actor:'BTN',type:'call',size:null}],
      turn:    [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:80},{actor:'BB',type:'call',size:null}],
      river:   [{actor:'BB',type:'check'},{actor:'BTN',type:'bet',size:110},{actor:'BB',type:'allin',size:110}],
    },
    result: 'won', amount: 560,
    notes: 'AA held vs SB short shove and BB cooler — won main + side pot',
    potSize: 560, mainPot: 180, sidePots: [380],
    liveRead: { category: 'sizing', finding: 'BB flat 3-way after SB shove = strong but not nuts', confidence: 4, outcome: 'correct' },
  },
  // Hand with no effective stack entered (left blank in CSV)
  {
    timestamp: '2026-03-15T22:25:00.000Z',
    position: 'CO', villainPositions: ['BB'],
    effStack: 0, numPlayers: 2,
    heroCards: [{rank:'T',suit:'s'},{rank:'T',suit:'h'}],
    villainCards: [],
    boardCards: { flop: [{rank:'8',suit:'c'},{rank:'5',suit:'d'},{rank:'2',suit:'h'}], turn: [{rank:'4',suit:'s'}], river: [{rank:'J',suit:'c'}] },
    streetActions: {
      preflop: [{actor:'CO',type:'raise',size:6},{actor:'BB',type:'call',size:null}],
      flop:    [{actor:'BB',type:'check'},{actor:'CO',type:'bet',size:8},{actor:'BB',type:'call',size:null}],
      turn:    [{actor:'BB',type:'check'},{actor:'CO',type:'bet',size:18},{actor:'BB',type:'fold',size:null}],
      river:   [],
    },
    result: 'won', amount: 28,
    notes: 'Forgot to log effective stack',
    potSize: 28, mainPot: 28, sidePots: [],
    liveRead: null,
  },
  // Hand with blank winnings + blank pot (minimal entry)
  {
    timestamp: '2026-03-15T22:40:00.000Z',
    position: 'UTG', villainPositions: ['BB'],
    effStack: 0, numPlayers: 2,
    heroCards: [{rank:'A',suit:'d'},{rank:'Q',suit:'s'}],
    villainCards: [],
    boardCards: { flop: [], turn: [], river: [] },
    streetActions: { preflop: [], flop: [], turn: [], river: [] },
    result: 'folded', amount: 0,
    notes: 'Quick note only — did not log actions',
    potSize: 0, mainPot: 0, sidePots: [],
    liveRead: null,
  },
]

function formatStreetSeq(actions, heroPos, opts = {}) {
  if (!actions || !actions.length) return ''
  return actions.map((a, i) => {
    const label = labelFor(actions, i)
    const sz    = impliedSize(actions, i, opts)
    const size  = sz ? ` ${sz}` : ''
    const actor = heroPos && a.actor === heroPos ? `${a.actor}(Hero)` : a.actor
    return `${actor}:${label}${size}`
  }).join(' ')
}

function compoundLabel(actions, idx) {
  const a = actions[idx]
  if (a.type === 'allin') return 'allin'
  if (a.type !== 'raise') return a.type
  const raiseCount = actions.slice(0, idx + 1).filter(x => x.type === 'raise').length
  if (raiseCount === 1) return 'raise'
  return `${raiseCount + 1}-bet`
}

function heroLine(sa, pos) {
  return ['preflop','flop','turn','river'].map(s => {
    const acts = (sa[s] || []).filter(a => a.actor === pos)
    if (!acts.length) return null
    return acts.map(a => compoundLabel(sa[s], sa[s].indexOf(a))).join('-')
  }).filter(Boolean).join(' / ')
}

function boardTexture(flop) {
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
  const connected   = maxGap <= 2
  const highRank    = rankNums[2]
  const overcardsAbove = 12 - highRank  // e.g. J(9) → 3 overcards (Q,K,A)
  const manyAbove   = overcardsAbove >= 3
  if (isPaired) return 'paired'
  if (isMonotone || (connected && suitedTwo)) return 'wet'
  if (suitedTwo || connected || manyAbove) return 'dynamic'
  return 'dry'
}

const header = [
  'ROOM','STAKES',
  'HAND #',
  'DATE','TIME',
  'HERO','VILLAIN',
  'HERO_POS','VILLAIN_POS','EFF_STACK','PLAYERS',
  'SEQ_PREFLOP',
  'FLOP_BOARD','BOARD_TEXTURE','SEQ_FLOP',
  'TURN_BOARD','SEQ_TURN',
  'RIVER_BOARD','SEQ_RIVER',
  'RESULT',
  'WINNINGS',
  'WIN','LOSS','CHOP',
  'BLUFF_ATTEMPT','BLUFF_SUCCESS',
  'WENT_TO_SHOWDOWN',
  'NOTES',
  'HERO_LINE',
  'HERO_PREFLOP','HERO_FLOP','HERO_TURN','HERO_RIVER',
  'VILLAIN_PREFLOP','VILLAIN_FLOP','VILLAIN_TURN','VILLAIN_RIVER',
  'POT_TOTAL','MAIN_POT','SIDE_POTS',
  'TELL_CATEGORY','TELL_FINDING','TELL_CONFIDENCE','TELL_OUTCOME',
]

const STREETS = ['preflop', 'flop', 'turn', 'river']
const sortedHandIds = [...hands]
  .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
  .map(h => h.timestamp)

const rows = [header]

const stakeParts = (session.stakes || '').split('/').map(Number)
const bb         = stakeParts[1] || 0

hands.forEach((h) => {
  const sa  = h.streetActions || {}
  const lr  = h.liveRead      || {}
  const bc  = h.boardCards    || {}
  const r   = h.result        || ''
  const amt = Number(h.amount) || 0
  const pos = h.position      || ''
  const handNum = sortedHandIds.indexOf(h.timestamp) + 1
  const nz = v => (v === 0 || v == null || v === '') ? '' : v
  const pnl = amt > 0 ? (handWon(r) ? amt : handLost(r) ? -amt : '') : ''

  rows.push([
    q(session.venue),
    q(session.stakes),
    handNum,
    new Date(h.timestamp).toLocaleDateString('en-US', { year:'numeric', month:'2-digit', day:'2-digit' }),
    new Date(h.timestamp).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' }),
    fmtCards(h.heroCards),
    fmtCards(h.villainCards),
    pos,
    (h.villainPositions || []).join(' '),
    nz(h.effStack),
    h.numPlayers,
    q(formatStreetSeq(sa.preflop || [], pos, { isPreflop: true, bb })),
    fmtCards(bc.flop), boardTexture(bc.flop), q(formatStreetSeq(sa.flop || [], pos)),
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

const csv = rows.map(r => r.join(',')).join('\n')
const outPath = join(homedir(), 'Desktop', 'poker-sample-export.csv')
writeFileSync(outPath, csv, 'utf8')
console.log(`Written to ${outPath}`)
