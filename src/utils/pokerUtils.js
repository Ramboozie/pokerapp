export const PREFLOP_ORDER  = ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
export const POSTFLOP_ORDER = ['SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN']

export function getStreetState(actions, allPlayers, isPreflop, alreadyFolded = new Set()) {
  const fullOrder = isPreflop ? PREFLOP_ORDER : POSTFLOP_ORDER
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
    const availableActions = isPreflop
      ? (nextPlayer === 'BB' ? ['check', 'raise'] : ['call', 'raise'])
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

export function computePot(streetActions, sb = 0, bb = 0) {
  let total = sb + bb
  let lastAgg = bb
  ;(streetActions.preflop || []).forEach(a => {
    const alreadyIn = a.actor === 'BB' ? bb : a.actor === 'SB' ? sb : 0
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

export function computePots(streetActions, sb = 0, bb = 0, allInPlayers = {}) {
  // Build each player's total committed chips
  const committed = {}
  const addCommit = (actor, amount) => { committed[actor] = (committed[actor] || 0) + amount }

  // Seed blinds
  if (sb > 0) { const sbActor = Object.keys(allInPlayers).find(a => a === 'SB') || 'SB'; addCommit(sbActor, sb) }
  if (bb > 0) { const bbActor = Object.keys(allInPlayers).find(a => a === 'BB') || 'BB'; addCommit(bbActor, bb) }

  let lastAgg = bb
  ;(streetActions.preflop || []).forEach(a => {
    const alreadyIn = a.actor === 'BB' ? bb : a.actor === 'SB' ? sb : 0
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
  if (!players.length) return { main: sb + bb, sides: [], total: sb + bb }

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
// for `call` (matches last bet/raise/allin) and `check` by BB on preflop (= bb).
export function impliedSize(actions, idx, { isPreflop, bb } = {}) {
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

export function formatStreetSeq(actions, heroPos, opts = {}) {
  if (!actions || !actions.length) return ''
  return actions.map((a, i) => {
    const sz    = impliedSize(actions, i, opts)
    const size  = sz ? ` ${sz}` : ''
    const actor = heroPos && a.actor === heroPos ? `${a.actor}(Hero)` : a.actor
    return `${actor}:${compoundLabel(actions, i)}${size}`
  }).join(' ')
}
