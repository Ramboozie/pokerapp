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
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? JSON.parse(raw) : initialState
    } catch {
      return initialState
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {}
  }, [state])

  const startSession = (data) => {
    const id = uuid()
    const session = {
      id,
      startedAt: new Date().toISOString(),
      endedAt: null,
      gameType: data.gameType || 'NLH',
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

  const endSession = () => {
    setState(prev => ({
      ...prev,
      sessions: prev.sessions.map(s =>
        s.id === prev.activeSessionId
          ? { ...s, endedAt: new Date().toISOString() }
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

  const activeSession = state.sessions.find(s => s.id === state.activeSessionId) || null

  const getSessionHands = (sid) => state.hands.filter(h => h.sessionId === sid)
  const getSessionTells = (sid) => state.tells.filter(t => t.sessionId === sid)

  const sessionPnL = (sid) => {
    const hands = state.hands.filter(h => h.sessionId === sid)
    return hands.reduce((sum, h) => {
      if (h.result === 'won') return sum + (Number(h.amount) || 0)
      if (h.result === 'lost') return sum - (Number(h.amount) || 0)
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
      startSession,
      endSession,
      logHand,
      logTell,
      updateTell,
      deleteHand,
      deleteTell,
      deleteSession,
      getSessionHands,
      getSessionTells,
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
