import React, { createContext, useContext, useState, useEffect } from 'react'
import { v4 as uuid } from 'uuid'

const PokerContext = createContext(null)

const STORAGE_KEY = 'poker-notes-v1'

const initialState = {
  sessions: [],
  hands: [],
  tells: [],
  activeSessionId: null,
}

export function PokerProvider({ children }) {
  const [loadProblem, setLoadProblem] = useState(false)
  const [saveError, setSaveError] = useState(false)

  const [state, setState] = useState(() => {
    let raw = null
    try {
      raw = localStorage.getItem(STORAGE_KEY)
      return raw ? { ...initialState, ...JSON.parse(raw) } : initialState
    } catch {
      // Unreadable data: keep a copy before the first save overwrites it, then start empty.
      try { if (raw) localStorage.setItem(`${STORAGE_KEY}-unreadable-${Date.now()}`, raw) } catch { /* ignore */ }
      setTimeout(() => setLoadProblem(true), 0)
      return initialState
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [state])

  const startSession = (data) => {
    const id = uuid()
    const session = {
      id,
      startedAt: new Date().toISOString(),
      endedAt: null,
      gameType: data.gameType || 'NLH',
      gameStyle: data.gameStyle || [],
      stakes: data.stakes || '',
      venue: data.venue || '',
      notes: data.notes || '',
    }
    setState(prev => ({
      ...prev,
      sessions: [...prev.sessions, session],
      activeSessionId: id,
    }))
    return id
  }

  const endSession = (resultData = {}) => {
    setState(prev => ({
      ...prev,
      sessions: prev.sessions.map(s =>
        s.id === prev.activeSessionId
          ? { ...s, endedAt: new Date().toISOString(), ...resultData }
          : s
      ),
      activeSessionId: null,
    }))
  }

  const logHand = (data) => {
    const id = uuid()
    setState(prev => ({
      ...prev,
      hands: [...prev.hands, {
        id,
        sessionId: prev.activeSessionId,
        timestamp: new Date().toISOString(),
        ...data,
      }],
    }))
    return id
  }

  const logTell = (data) => {
    const id = uuid()
    setState(prev => ({
      ...prev,
      tells: [...prev.tells, {
        id,
        sessionId: prev.activeSessionId,
        timestamp: new Date().toISOString(),
        ...data,
      }],
    }))
    return id
  }

  const updateTell = (tellId, updates) => {
    setState(prev => ({
      ...prev,
      tells: prev.tells.map(t => t.id === tellId ? { ...t, ...updates } : t),
    }))
  }

  const updateHand = (handId, updates) => {
    setState(prev => ({
      ...prev,
      hands: prev.hands.map(h => h.id === handId ? { ...h, ...updates } : h),
    }))
  }

  const deleteHand = (handId) => {
    setState(prev => ({
      ...prev,
      hands: prev.hands.filter(h => h.id !== handId),
    }))
  }

  const deleteTell = (tellId) => {
    setState(prev => ({
      ...prev,
      tells: prev.tells.filter(t => t.id !== tellId),
    }))
  }

  const deleteSession = (sessionId) => {
    setState(prev => ({
      ...prev,
      sessions: prev.sessions.filter(s => s.id !== sessionId),
      hands: prev.hands.filter(h => h.sessionId !== sessionId),
      tells: prev.tells.filter(t => t.sessionId !== sessionId),
      activeSessionId: prev.activeSessionId === sessionId ? null : prev.activeSessionId,
    }))
  }

  const updateSession = (sessionId, updates) => {
    setState(prev => ({
      ...prev,
      sessions: prev.sessions.map(s => s.id === sessionId ? { ...s, ...updates } : s),
    }))
  }

  const activeSession = state.sessions.find(s => s.id === state.activeSessionId) || null

  const getSessionHands = (sid) => state.hands.filter(h => h.sessionId === sid)
  const getSessionTells = (sid) => state.tells.filter(t => t.sessionId === sid)
  const getHandsWithTells = (sid) => state.hands.filter(h => h.sessionId === sid && h.liveRead)

  const sessionPnL = (sid) => {
    const hands = state.hands.filter(h => h.sessionId === sid)
    return hands.reduce((sum, h) => {
      if (h.result === 'won' || h.result === 'bluff-success') return sum + (Number(h.amount) || 0)
      if (h.result === 'lost' || h.result === 'bluff-fail' || h.result === 'folded') return sum - (Number(h.amount) || 0)
      return sum
    }, 0)
  }

  return (
    <PokerContext.Provider value={{
      sessions: state.sessions,
      hands: state.hands,
      tells: state.tells,
      activeSessionId: state.activeSessionId,
      activeSession,
      saveError,
      loadProblem,
      startSession,
      endSession,
      logHand,
      logTell,
      updateTell,
      updateHand,
      deleteHand,
      deleteTell,
      deleteSession,
      updateSession,
      getSessionHands,
      getSessionTells,
      getHandsWithTells,
      sessionPnL,
    }}>
      {children}
    </PokerContext.Provider>
  )
}

export const usePoker = () => {
  const ctx = useContext(PokerContext)
  if (!ctx) throw new Error('usePoker must be used within PokerProvider')
  return ctx
}
