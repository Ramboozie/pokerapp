// Add sessions from a backup file to the data already in the app, without replacing anything.
// Matching is by id (every session, hand and tell gets a unique id when it is created):
//  - a session / hand / tell that is already here is left exactly as it is (your current copy wins)
//  - one that is only in the file is added
//  - hands in the file that belong to a session the app has (or is adding) are added, even when that
//    session already exists here (e.g. a hand logged on another device); hands with no session are skipped
//  - an unfinished session in the file is added as finished, so it can never clash with your live session
//  - the live session and activeSessionId of the app are never touched

const arr = v => (Array.isArray(v) ? v : [])

export function parseBackupText(text) {
  let data
  try { data = JSON.parse(text) } catch { return { error: 'This file is not valid JSON.' } }
  if (!data || !Array.isArray(data.sessions) || !Array.isArray(data.hands)) {
    return { error: 'This is not a pokerapp backup (it has no sessions or hands).' }
  }
  return { data: { sessions: data.sessions, hands: data.hands, tells: arr(data.tells), activeSessionId: data.activeSessionId ?? null } }
}

export function planMerge(current, incoming) {
  const curSessions = new Set(arr(current.sessions).map(s => s.id))
  const curHands = new Set(arr(current.hands).map(h => h.id))
  const curTells = new Set(arr(current.tells).map(t => t.id))

  const seenS = new Set()
  const freshSessions = []
  let sessionsAlreadyHere = 0
  for (const s of arr(incoming.sessions)) {
    if (!s || !s.id || seenS.has(s.id)) continue
    seenS.add(s.id)
    if (curSessions.has(s.id)) sessionsAlreadyHere++
    else freshSessions.push(s)
  }
  const freshIds = new Set(freshSessions.map(s => s.id))
  const known = new Set([...curSessions, ...freshIds])

  const seenH = new Set()
  const hands = []
  let handsInExistingSessions = 0, handsSkipped = 0, handsAlreadyHere = 0
  for (const h of arr(incoming.hands)) {
    if (!h || !h.id || seenH.has(h.id)) continue
    seenH.add(h.id)
    if (curHands.has(h.id)) { handsAlreadyHere++; continue }
    if (!known.has(h.sessionId)) { handsSkipped++; continue }
    hands.push(h)
    if (!freshIds.has(h.sessionId)) handsInExistingSessions++
  }

  const seenT = new Set()
  const tells = []
  for (const t of arr(incoming.tells)) {
    if (!t || !t.id || seenT.has(t.id) || curTells.has(t.id) || !known.has(t.sessionId)) continue
    seenT.add(t.id)
    tells.push(t)
  }

  const lastHand = {}
  arr(incoming.hands).forEach(h => {
    if (h && h.sessionId && h.timestamp && (!lastHand[h.sessionId] || h.timestamp > lastHand[h.sessionId])) lastHand[h.sessionId] = h.timestamp
  })
  let unfinishedClosed = 0
  const sessions = freshSessions.map(s => {
    if (s.endedAt) return s
    unfinishedClosed++
    return { ...s, endedAt: lastHand[s.id] || s.startedAt }
  })

  const handCountBySession = {}
  hands.forEach(h => { handCountBySession[h.sessionId] = (handCountBySession[h.sessionId] || 0) + 1 })

  return {
    sessions, hands, tells,
    summary: {
      newSessions: sessions.map(s => ({ id: s.id, startedAt: s.startedAt, stakes: s.stakes, venue: s.venue, hands: handCountBySession[s.id] || 0 })),
      sessionsAlreadyHere, handsAlreadyHere, handsInExistingSessions, handsSkipped, unfinishedClosed,
      newHands: hands.length, newTells: tells.length,
    },
  }
}

export const isNothingNew = plan => plan.sessions.length === 0 && plan.hands.length === 0 && plan.tells.length === 0

export function applyMerge(current, plan) {
  return {
    ...current,
    sessions: [...arr(current.sessions), ...plan.sessions],
    hands: [...arr(current.hands), ...plan.hands],
    tells: [...arr(current.tells), ...plan.tells],
  }
}

// What a full Restore (replace) would throw away: things that exist now but are not in the file.
export function describeReplace(current, incoming) {
  const fileSessions = new Set(arr(incoming.sessions).map(s => s && s.id))
  const fileHands = new Set(arr(incoming.hands).map(h => h && h.id))
  return {
    currentSessions: arr(current.sessions).length,
    currentHands: arr(current.hands).length,
    fileSessions: arr(incoming.sessions).length,
    fileHands: arr(incoming.hands).length,
    sessionsLost: arr(current.sessions).filter(s => !fileSessions.has(s.id)).length,
    handsLost: arr(current.hands).filter(h => !fileHands.has(h.id)).length,
  }
}

const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

export function replaceConfirmText(d) {
  const lines = [
    `Replace your data with this file?`,
    `Now: ${n(d.currentSessions, 'session')}, ${n(d.currentHands, 'hand')}.`,
    `File: ${n(d.fileSessions, 'session')}, ${n(d.fileHands, 'hand')}.`,
  ]
  if (d.sessionsLost > 0 || d.handsLost > 0) {
    lines.push(`WARNING: ${n(d.sessionsLost, 'session')} and ${n(d.handsLost, 'hand')} you have now are not in the file and will be removed.`)
    lines.push(`(Use "Add from backup" to keep them.)`)
  }
  lines.push(`A safety copy of your current data is saved first, and you can undo from History.`)
  return lines.join('\n')
}
