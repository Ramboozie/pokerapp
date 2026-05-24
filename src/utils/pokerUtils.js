export const PREFLOP_ORDER  = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
export const POSTFLOP_ORDER = ['SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN']

// Parse a stakes string like "2/5", "2/5/10", or ".25/.50".
// Returns { sb, bb, straddle } where straddle is 0 if not present.
export function parseStakes(stakesStr = '') {
  const parts = stakesStr.split('/').map(s => Number(s) || 0)
  return {
    sb:       parts[0] || 0,
    bb:       parts[1] || 0,
    straddle: parts[2] || 0,
  }
}

// Default straddle position: UTG (the seat directly after BB).
// Returns the straddle actor only if both straddle > 0 AND that actor is in the player set.
export function getStraddleActor(allPlayers, straddle, position = 'UTG') {
  if (!straddle || !allPlayers?.includes(position)) return null
  return position
}

// Preflop action order, accounting for a straddle (which acts last like BB).
export function getPreflopOrder(straddleActor) {
  if (!straddleActor) return PREFLOP_ORDER
  const idx = PREFLOP_ORDER.indexOf(straddleActor)
  if (idx === -1) return PREFLOP_ORDER
  return [
    ...PREFLOP_ORDER.slice(idx + 1),
    ...PREFLOP_ORDER.slice(0, idx),
    straddleActor,
  ]
}

// The actor with the largest blind/straddle posted — they get the "option" preflop
// (check/raise instead of call/raise) when no one has raised.
export function getLastBlindActor(allPlayers, straddleActor) {
  if (straddleActor && allPlayers.includes(straddleActor)) return straddleActor
  if (allPlayers.includes('BB')) return 'BB'
  return null
}

// How much each blind actor already has in the pot.
export function getBlindCommitted(actor, { sb = 0, bb = 0, straddle = 0, straddleActor = null } = {}) {
  if (actor === 'SB') return sb
  if (actor === 'BB') return bb
  if (actor === straddleActor) return straddle
  return 0
}

export function getStreetState(actions, allPlayers, isPreflop, alreadyFolded = new Set(), opts = {}) {
  const { straddleActor = null } = opts
  const fullOrder = isPreflop ? getPreflopOrder(straddleActor) : POSTFLOP_ORDER
  const order = fullOrder.filter(p => allPlayers.includes(p))

  const foldedThisStreet = new Set(actions.filter(a => a.type === 'fold').map(a => a.actor))
  const foldedPlayers = new Set([...alreadyFolded, ...foldedThisStreet])
  const activePlayers = order.filter(p => !foldedPlayers.has(p))

  if (activePlayers.length <= 1) {
    return { currentActor: null, availableActions: [], isComplete: true, foldedPlayers }
  }

  let lastAggressorIdx = -1
  for (let i = actions.length - 1; i >= 0; i--) {
    if (actions[i].type === 'bet' || actions[i].type === 'raise') {
      lastAggressorIdx = i; break
    }
  }

  if (lastAggressorIdx === -1) {
    const acted = new Set(actions.filter(a => a.type === 'check' || a.type === 'call').map(a => a.actor))
    const nextPlayer = activePlayers.find(p => !acted.has(p))
    if (!nextPlayer) return { currentActor: null, availableActions: [], isComplete: true, foldedPlayers }
    const lastBlindActor = getLastBlindActor(allPlayers, straddleActor)
    const availableActions = isPreflop
      ? (nextPlayer === lastBlindActor ? ['check', 'raise'] : ['call', 'raise'])
      : ['check', 'bet']
    return { currentActor: nextPlayer, availableActions, isComplete: false, foldedPlayers }
  }

  const lastAggressor = actions[lastAggressorIdx].actor
  const actedAfterRaise = new Set(actions.slice(lastAggressorIdx + 1).map(a => a.actor))
  const aggressorIdxInOrder = order.indexOf(lastAggressor)
  const rotatedOrder = [
    ...order.slice(aggressorIdxInOrder + 1),
    ...order.slice(0, aggressorIdxInOrder),
  ].filter(p => activePlayers.includes(p))

  const nextPlayer = rotatedOrder.find(p => !actedAfterRaise.has(p))
  if (!nextPlayer) return { currentActor: null, availableActions: [], isComplete: true, foldedPlayers }
  const raiseCount = actions.filter(a => a.type === 'bet' || a.type === 'raise').length
  const availableActions = (isPreflop && raiseCount < 2) ? ['call', 'raise'] : ['fold', 'call', 'raise']
  return { currentActor: nextPlayer, availableActions, isComplete: false, foldedPlayers }
}

export function computePot(streetActions, sb = 0, bb = 0, straddle = 0, straddleActor = null) {
  let total = sb + bb + (straddleActor ? straddle : 0)
  // Initial cost-to-call preflop is the straddle if posted, else BB.
  let lastAgg = (straddleActor && straddle) ? straddle : bb
  const blindCtx = { sb, bb, straddle, straddleActor }
  ;(streetActions.preflop || []).forEach(a => {
    const alreadyIn = getBlindCommitted(a.actor, blindCtx)
    if (a.type === 'bet' || a.type === 'raise') {
      total += (a.size || 0) - alreadyIn; lastAgg = a.size || 0
    } else if (a.type === 'call') {
      total += lastAgg - alreadyIn
    }
  })
  ;['flop', 'turn', 'river'].forEach(street => {
    let streetLastAgg = 0
    ;(streetActions[street] || []).forEach(a => {
      if (a.type === 'bet' || a.type === 'raise') {
        total += (a.size || 0); streetLastAgg = a.size || 0
      } else if (a.type === 'call') {
        total += streetLastAgg
      }
    })
  })
  return total
}

export function computePots(streetActions, sb = 0, bb = 0, allInPlayers = {}, straddle = 0, straddleActor = null) {
  // Build each player's total committed chips
  const committed = {}
  const addCommit = (actor, amount) => { committed[actor] = (committed[actor] || 0) + amount }

  // Seed blinds
  if (sb > 0)                       addCommit('SB', sb)
  if (bb > 0)                       addCommit('BB', bb)
  if (straddleActor && straddle > 0) addCommit(straddleActor, straddle)

  const blindCtx = { sb, bb, straddle, straddleActor }
  let lastAgg = (straddleActor && straddle) ? straddle : bb
  ;(streetActions.preflop || []).forEach(a => {
    const alreadyIn = getBlindCommitted(a.actor, blindCtx)
    if (a.type === 'bet' || a.type === 'raise' || a.type === 'allin') {
      const net = (a.size || 0) - alreadyIn; addCommit(a.actor, net); lastAgg = a.size || 0
    } else if (a.type === 'call') {
      addCommit(a.actor, lastAgg - alreadyIn)
    }
  })
  ;['flop', 'turn', 'river'].forEach(street => {
    let streetLastAgg = 0
    ;(streetActions[street] || []).forEach(a => {
      if (a.type === 'bet' || a.type === 'raise' || a.type === 'allin') {
        addCommit(a.actor, a.size || 0); streetLastAgg = a.size || 0
      } else if (a.type === 'call') {
        addCommit(a.actor, streetLastAgg)
      }
    })
  })

  const players = Object.keys(committed)
  if (!players.length) {
    const seed = sb + bb + (straddleActor ? straddle : 0)
    return { main: seed, sides: [], total: seed }
  }

  // All-in levels sorted ascending
  const allInAmounts = Object.entries(allInPlayers)
    .map(([actor, amount]) => ({ actor, cap: amount }))
    .sort((a, b) => a.cap - b.cap)

  if (!allInAmounts.length) {
    const total = Object.values(committed).reduce((s, v) => s + v, 0)
    return { main: total, sides: [], total }
  }

  const pots = []
  let prevCap = 0
  const remaining = { ...committed }

  for (const { cap } of allInAmounts) {
    const level = cap - prevCap
    if (level <= 0) continue
    let potAmount = 0
    for (const p of players) {
      const contrib = Math.min(remaining[p] || 0, level)
      potAmount += contrib
      remaining[p] = (remaining[p] || 0) - contrib
    }
    pots.push(potAmount)
    prevCap = cap
  }

  // Remaining chips form the last side pot (players not all-in)
  const leftover = Object.values(remaining).reduce((s, v) => s + v, 0)
  if (leftover > 0) pots.push(leftover)

  const total = pots.reduce((s, v) => s + v, 0)
  return { main: pots[0] || 0, sides: pots.slice(1), total }
}

export function getNextActions(actions) {
  if (!actions.length) return ['check', 'bet']
  const last = actions[actions.length - 1]
  if (last.type === 'check') {
    const prev = actions[actions.length - 2]
    if (prev && prev.type === 'check') return []
    return ['check', 'bet']
  }
  if (last.type === 'bet' || last.type === 'raise') return ['fold', 'call', 'raise']
  return []
}

export function compoundLabel(actions, idx) {
  const a = actions[idx]
  if (a.type === 'raise') {
    const raiseCount = actions.slice(0, idx + 1).filter(x => x.type === 'raise').length
    if (raiseCount === 1) {
      const prevWasCheck = actions.slice(0, idx).some(x => x.actor === a.actor && x.type === 'check')
      return prevWasCheck ? 'chk-raise' : 'raise'
    }
    return `${raiseCount + 1}-bet`
  }
  return a.type
}

// Computes the chip amount associated with an action, including implied amounts
// for `call` (matches last bet/raise/allin) and `check` by the last blind on preflop.
export function impliedSize(actions, idx, { isPreflop, bb, straddle = 0, straddleActor = null } = {}) {
  const a = actions[idx]
  if (!a) return null
  if (a.size) return a.size
  // Initial preflop cost-to-call is straddle if posted, else bb.
  const preflopOpenSize = (straddleActor && straddle) ? straddle : bb
  if (a.type === 'call') {
    for (let i = idx - 1; i >= 0; i--) {
      const p = actions[i]
      if ((p.type === 'bet' || p.type === 'raise' || p.type === 'allin') && p.size) return p.size
    }
    return isPreflop && preflopOpenSize ? preflopOpenSize : null
  }
  if (a.type === 'check' && isPreflop) {
    if (a.actor === straddleActor && straddle) return straddle
    if (a.actor === 'BB' && bb && !straddleActor) return bb
  }
  return null
}

export function formatStreetSeq(actions, heroPos, opts = {}) {
  if (!actions || !actions.length) return ''
  return actions.map((a, i) => {
    const sz    = impliedSize(actions, i, opts)
    const size  = sz ? ` ${sz}` : ''
    const actor = heroPos && a.actor === heroPos ? `${a.actor}(Hero)` : a.actor
    return `${actor}:${compoundLabel(actions, i)}${size}`
  }).join(' ')
}
