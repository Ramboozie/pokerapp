import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, Plus, Minus, Eye, EyeOff, RotateCcw, Lock, Unlock, X, Star } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { POSITION_COLORS, RESULT_STYLES, TELL_CATEGORIES, TELL_CATEGORY_COLOR } from '../constants/gameConstants.js'
import { TELL_PRESETS } from '../constants/tellPresets.js'
import { RANKS, SUITS, SUIT_BY_ID } from '../constants/cardConstants.js'

import { analyzeHand, buildAction, compoundLabel, computePot, parseStakes, runoutMessage } from '../utils/pokerUtils.js'
import CardPicker from '../components/CardPicker.jsx'
import { isKeySpot, toggleKeySpot, pruneKeySpots, sortKeySpots } from '../utils/keySpots.js'
import { loadDraft, saveDraft, clearDraft } from '../utils/handDraft.js'
import { suggestAmount, cleanAmount, hasAmount, amountKind } from '../utils/handAmount.js'
import { isCompleteHand, pruneVillainHands, legacyVillainCards, nextVillainNeedingCards, villainCardsExcept } from '../utils/villainHands.js'
import { clampCount, DEFAULT_PLAYERS_DEALT, MIN_PLAYERS_DEALT, MAX_PLAYERS_DEALT } from '../utils/counts.js'
import { positionsForTable, positionLabel, isHeadsUpTable, straddleSeatsForTable, defaultStraddleSeat } from '../utils/tablePositions.js'

const OUTCOMES = [
  { id: 'correct',   label: 'Correct',   cls: 'bg-emerald-700 text-emerald-200 border-emerald-600' },
  { id: 'incorrect', label: 'Incorrect', cls: 'bg-red-800 text-red-200 border-red-700'             },
  { id: 'n/a',       label: 'N/A',       cls: 'bg-gray-700 text-gray-200 border-gray-600'          },
]

const STREETS = [
  { id: 'preflop', label: 'Pre' },
  { id: 'flop',    label: 'Flop' },
  { id: 'turn',    label: 'Turn' },
  { id: 'river',   label: 'River' },
]

const BLANK_STREETS    = { preflop: [], flop: [], turn: [], river: [] }
const BOARD_CARD_COUNT = { flop: 3, turn: 1, river: 1 }
const HERO_CLS    = 'bg-blue-600/30 text-blue-300 border-blue-500/50'
const VILLAIN_CLS = 'bg-orange-600/30 text-orange-300 border-orange-500/50'


export default function HandLogger({ navigate }) {
  const { logHand, activeSession, getSessionHands, getHandsWithTells, sessionPnL } = usePoker()

  // A hand left half-logged (phone call, app switch, reload, tapping another tab) is restored from its draft.
  const [savedDraft] = useState(() => loadDraft(activeSession?.id))
  const d = savedDraft?.fields || {}
  const [draftBanner, setDraftBanner] = useState(!!savedDraft)

  const [position, setPosition]     = useState(d.position ?? '')
  const [numPlayers, setNumPlayers] = useState(d.numPlayers ?? 2)
  const [playersDealt, setPlayersDealt] = useState(d.playersDealt ?? DEFAULT_PLAYERS_DEALT)   // players dealt in this hand (table size)
  // Straddle is per hand. A session set up as e.g. "2/5/10" starts each hand with Straddle = Yes.
  const stakesInit = parseStakes(activeSession?.stakes || '')
  const [straddleOn, setStraddleOn]     = useState(d.straddleOn ?? stakesInit.straddle > 0)
  const [straddleSeat, setStraddleSeat] = useState(d.straddleSeat ?? defaultStraddleSeat(DEFAULT_PLAYERS_DEALT))
  const [straddleAmt, setStraddleAmt]   = useState(d.straddleAmt ?? String(stakesInit.straddle || stakesInit.bb * 2 || ''))
  const [effStacks, setEffStacks]   = useState(d.effStacks ?? {})        // { POS: amount }
  const [effStep, setEffStep]       = useState('idle')  // 'idle' | 'select' | 'enter'  (stacks are optional)
  const [effPlayer, setEffPlayer]   = useState('')
  const [effAmount, setEffAmount]   = useState('')
  const [result, setResult]         = useState(d.result ?? '')
  const [amount, setAmount]         = useState(d.amount ?? '')   // optional net win / loss in $, see utils/handAmount.js
  const [notes, setNotes]           = useState(d.notes ?? '')

  const [villainPositions, setVillainPositions] = useState(d.villainPositions ?? [])
  const [positionsLocked, setPositionsLocked]   = useState(d.positionsLocked ?? false)

  const [streetActions, setStreetActions] = useState(d.streetActions ?? BLANK_STREETS)
  const [activeStreet, setActiveStreet]   = useState(d.activeStreet ?? 'preflop')
  const [awaitingSize, setAwaitingSize]   = useState(false)
  const [pendingType, setPendingType]     = useState(null)
  const [pendingActor, setPendingActor]   = useState(null)
  const [pendingSize, setPendingSize]     = useState('')

  const [heroCards, setHeroCards]               = useState(d.heroCards ?? [])
  const [villainHands, setVillainHands]         = useState(d.villainHands ?? {})     // { SEAT: [card, card] }, one entry per villain
  const [activeVillain, setActiveVillain]       = useState(null)   // villain whose cards are being entered
  const [showVillainCards, setShowVillainCards]     = useState(d.showVillainCards ?? false)
  const [boardCards, setBoardCards]                 = useState(d.boardCards ?? { flop: [], turn: [], river: [] })
  const [selectedBoardIdx, setSelectedBoardIdx]     = useState(null)
  const [keySpots, setKeySpots]                     = useState(d.keySpots ?? [])   // starred actions: [{ street, index }]

  // A star only ever points at an action that still exists (undo / reset removes it).
  useEffect(() => { setKeySpots(prev => { const next = pruneKeySpots(prev, streetActions); return next.length === prev.length ? prev : next }) }, [streetActions])
  useEffect(() => { setSelectedBoardIdx(null) }, [activeStreet, boardCards.flop.length, boardCards.turn.length, boardCards.river.length])

  const [showTell, setShowTell]             = useState(d.showTell ?? false)
  const [category, setCategory]             = useState(d.category ?? '')
  const [selectedPreset, setSelectedPreset] = useState(d.selectedPreset ?? '')
  const [description, setDescription]       = useState(d.description ?? '')
  const [confidence, setConfidence]         = useState(d.confidence ?? 3)
  const [outcome, setOutcome]               = useState(d.outcome ?? 'correct')

  // Save the in-progress hand shortly after every change, and immediately when the app is hidden or closed.
  const draftFields = {
    position, numPlayers, playersDealt, straddleOn, straddleSeat, straddleAmt, effStacks, result, amount, notes,
    villainPositions, positionsLocked, streetActions, activeStreet, heroCards, villainHands, showVillainCards,
    boardCards, keySpots, showTell, category, selectedPreset, description, confidence, outcome,
  }
  const draftRef = useRef(draftFields)
  draftRef.current = draftFields
  const sessionIdForDraft = activeSession?.id
  useEffect(() => {
    const t = setTimeout(() => saveDraft(sessionIdForDraft, draftRef.current), 300)
    return () => clearTimeout(t)
  })
  useEffect(() => {
    const flush = () => saveDraft(sessionIdForDraft, draftRef.current)
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush) }
  }, [sessionIdForDraft])

  // ── Hand state: derived from the logged actions + effective stacks ──────────
  // (computed before the early return so the run-out effect below keeps hook order stable)
  const allPlayers    = [position, ...villainPositions].filter(Boolean)
  const { sb, bb } = parseStakes(activeSession?.stakes || '')
  // The straddler posts the straddle even when they are not in the hand (it is then dead money).
  const straddleSeats   = straddleSeatsForTable(playersDealt)
  const straddleAmount  = Number(straddleAmt) > 0 ? Number(straddleAmt) : 0
  const straddleActive  = straddleOn && straddleSeats.includes(straddleSeat) && straddleAmount > 0
  const straddle        = straddleActive ? straddleAmount : 0
  const straddleActor   = straddleActive ? straddleSeat : null
  const handCtx       = { players: allPlayers, sb, bb, straddle, straddleActor, stacks: effStacks, headsUpTable: isHeadsUpTable(playersDealt) }
  const tableSeats    = positionsForTable(playersDealt)
  const analysis      = (positionsLocked && allPlayers.length >= 2) ? analyzeHand(streetActions, handCtx) : null

  // When betting is over (all-in) the remaining streets need only board cards:
  // jump to the next street as soon as the current street's cards are all chosen.
  const streetCardsDone = (street) => boardCards[street].length >= BOARD_CARD_COUNT[street] && boardCards[street].every(c => c.suit)
  const cardsDoneRef = useRef({ flop: false, turn: false })
  useEffect(() => {
    ;['flop', 'turn'].forEach(street => {
      const done = streetCardsDone(street)
      if (done && !cardsDoneRef.current[street] && activeStreet === street && analysis?.streets[street].runout) {
        setActiveStreet(street === 'flop' ? 'turn' : 'river')
      }
      cardsDoneRef.current[street] = done
    })
  }, [boardCards, activeStreet, analysis?.streets.flop.runout, analysis?.streets.turn.runout])

  if (!activeSession) { navigate('dashboard'); return null }

  const canLock       = position && villainPositions.length === numPlayers - 1
  const curActions    = streetActions[activeStreet]
  const isPreflop     = activeStreet === 'preflop'

  const streetOrder   = ['preflop', 'flop', 'turn', 'river']
  const hasAllIns     = !!analysis && analysis.allIn.size > 0
  const streetState   = analysis
    ? analysis.streets[activeStreet]
    : { currentActor: null, availableActions: [], isComplete: false, foldedPlayers: new Set(),
        toCall: 0, callAmount: 0, maxTo: Infinity, canAllIn: false, streetBet: 0, streetCommit: {}, runout: false }

  const getActorLabel  = (pos) => {
    if (pos === position) return numPlayers <= 2 ? 'Hero' : `Hero (${pos})`
    return numPlayers <= 2 ? 'Villain' : pos
  }
  const getActorCls    = (pos) => pos === position ? HERO_CLS : VILLAIN_CLS

  const allUsedCards    = [...heroCards, ...Object.values(villainHands).flat(), ...Object.values(boardCards).flat()]
  const boardReady      = activeStreet === 'preflop' || (boardCards[activeStreet]?.length || 0) >= BOARD_CARD_COUNT[activeStreet]
  // potBreakdown: includes a bet still waiting for a response (used while action is pending
  // and for % sizing). potSettled: uncalled chips returned (used for saving + card entry).
  const computedPot     = analysis ? analysis.potLive.total : computePot(streetActions, sb, bb, straddle, straddleActor)
  const potBreakdown    = analysis ? analysis.potLive : { main: computedPot, sides: [], total: computedPot }
  const potSettled      = analysis ? analysis.pot : potBreakdown
  // Initial preflop "last raise" amount is the straddle if posted, else the BB.
  const preflopOpenSize = (straddleActor && straddle) ? straddle : bb
  const preflopLastAgg  = streetActions.preflop.reduce(
    (agg, a) => (a.type === 'bet' || a.type === 'raise' || a.type === 'allin') ? (a.size || agg) : agg, preflopOpenSize)

  // A street is "done" once its betting is finished — or when nobody can bet any more
  // (all-in run-out), in which case the next street's cards can be entered straight away.
  const streetDone = (street) => !!analysis && analysis.streets[street].isComplete &&
    (streetActions[street].length > 0 || analysis.streets[street].runout)
  const flopActionsComplete = positionsLocked && streetDone('flop')
  const turnActionsComplete = positionsLocked && streetDone('turn')
  const pickingBoard = (() => {
    if (!positionsLocked || activeStreet === 'preflop') return null
    if (activeStreet === 'flop' && boardCards.flop.length < 3) return { street: 'flop', idx: boardCards.flop.length }
    if (activeStreet === 'turn' && !boardCards.turn.length && boardCards.flop.length === 3 && flopActionsComplete) return { street: 'turn', idx: 0 }
    if (activeStreet === 'river' && !boardCards.river.length && boardCards.turn.length === 1 && turnActionsComplete) return { street: 'river', idx: 0 }
    return null
  })()

  // Compute which street the board picker is currently working on
  const boardActiveStreet = pickingBoard?.street || selectedBoardIdx?.street || null
  const findFirstBoardSuitless = (arr) => arr.findIndex(c => c && !c.suit)

  const handleBoardRankClick = (rank) => {
    if (!pickingBoard && !selectedBoardIdx) return
    const street = boardActiveStreet
    const arr = [...boardCards[street]]
    if (selectedBoardIdx && selectedBoardIdx.street === street && arr[selectedBoardIdx.idx]) {
      // Replace rank of selected card (keep suit)
      arr[selectedBoardIdx.idx] = { rank, suit: arr[selectedBoardIdx.idx].suit }
      setBoardCards(prev => ({ ...prev, [street]: arr }))
    } else {
      // Append new card without suit
      const newIdx = arr.length
      arr.push({ rank, suit: null })
      setBoardCards(prev => ({ ...prev, [street]: arr }))
      // Auto-advance: if street can accept more cards, leave selector clear so next rank appends; else move selector to first suitless
      const maxForStreet = BOARD_CARD_COUNT[street]
      if (arr.length >= maxForStreet) {
        const suitlessIdx = findFirstBoardSuitless(arr)
        if (suitlessIdx !== -1) setSelectedBoardIdx({ street, idx: suitlessIdx })
        else setSelectedBoardIdx(null)
      } else {
        setSelectedBoardIdx(null)
      }
    }
  }

  const handleBoardSuitClick = (suitId) => {
    const street = boardActiveStreet
    if (!street) return
    const arr = [...boardCards[street]]
    let targetIdx = selectedBoardIdx?.street === street ? selectedBoardIdx.idx : -1
    // If selected slot doesn't have a card, fall back to first suitless
    if (targetIdx === -1 || !arr[targetIdx]) {
      targetIdx = findFirstBoardSuitless(arr)
      if (targetIdx === -1) return
    }
    const wasSuitless = !arr[targetIdx].suit
    arr[targetIdx] = { rank: arr[targetIdx].rank, suit: suitId }
    setBoardCards(prev => ({ ...prev, [street]: arr }))
    // Only auto-advance if we just filled an originally-suitless card
    if (wasSuitless) {
      const nextSuitless = findFirstBoardSuitless(arr)
      if (nextSuitless !== -1) setSelectedBoardIdx({ street, idx: nextSuitless })
      else setSelectedBoardIdx(null)
    }
  }

  const handleBoardCardClick = (street, idx) => {
    const card = boardCards[street][idx]
    if (card) {
      setSelectedBoardIdx({ street, idx })
    }
  }

  const presets  = category ? (TELL_PRESETS[category] || []) : []
  const canSave  = position && result

  const clearPending = () => { setAwaitingSize(false); setPendingType(null); setPendingActor(null); setPendingSize('') }

  const toggleVillainPosition = (pos) => {
    if (positionsLocked) return
    setVillainPositions(prev => {
      if (prev.includes(pos)) {
        setEffStacks(es => { const n = { ...es }; delete n[pos]; return n })
        setVillainHands(h => { const n = { ...h }; delete n[pos]; return n })
        setActiveVillain(a => (a === pos ? null : a))
        return prev.filter(p => p !== pos)
      }
      return prev.length < numPlayers - 1 ? [...prev, pos] : prev
    })
    setEffStep('idle')
  }

  const changeNumPlayers = (delta) => {
    const next = Math.max(2, Math.min(5, playersDealt, numPlayers + delta))
    setNumPlayers(next)
    setPositionsLocked(false)
    setVillainPositions(prev => {
      const kept = prev.slice(0, next - 1)
      setEffStacks(es => {
        const valid = new Set([position, ...kept])
        return Object.fromEntries(Object.entries(es).filter(([k]) => valid.has(k)))
      })
      return kept
    })
    setEffStep('idle')
    setStreetActions(BLANK_STREETS)
    setBoardCards({ flop: [], turn: [], river: [] })
    setSelectedBoardIdx(null)
    setActiveStreet('preflop')
    clearPending()
  }

  // Players dealt in (table size). Can't be smaller than the players involved in the action, and
  // seats that don't exist at the new table size (e.g. UTG+1 at 4-handed) are dropped.
  const changeDealt = (n) => {
    const next = clampCount(n, MIN_PLAYERS_DEALT, MAX_PLAYERS_DEALT, playersDealt)
    setPlayersDealt(next)
    const seats = positionsForTable(next)
    const heroGone     = position && !seats.includes(position)
    const villainsGone = villainPositions.some(p => !seats.includes(p))
    const straddleMoved = straddleOn && !straddleSeatsForTable(next).includes(straddleSeat)
    if (straddleMoved) setStraddleSeat(defaultStraddleSeat(next))
    if (heroGone) setPosition('')
    if (villainsGone) setVillainPositions(v => v.filter(p => seats.includes(p)))
    if (heroGone || villainsGone || straddleMoved) {
      setEffStacks(es => Object.fromEntries(Object.entries(es).filter(([k]) => seats.includes(k) && (k !== position || !heroGone))))
      setEffStep('idle')
      setPositionsLocked(false)
      setStreetActions(BLANK_STREETS)
      setBoardCards({ flop: [], turn: [], river: [] })
      setSelectedBoardIdx(null)
      setActiveStreet('preflop')
      clearPending()
    }
    if (numPlayers > next) changeNumPlayers(next - numPlayers)
  }

  const selectEffPlayer  = (pos) => { setEffPlayer(pos); setEffAmount(String(effStacks[pos] || '')); setEffStep('enter') }
  const saveEffStack     = () => {
    const amt = Number(effAmount) || 0
    if (!effPlayer || amt <= 0) return
    const next = { ...effStacks, [effPlayer]: amt }
    setEffStacks(next)
    setEffPlayer(''); setEffAmount('')
    setEffStep('idle')
  }
  const removeEffStack   = (pos) => {
    setEffStacks(es => { const n = { ...es }; delete n[pos]; return n })
    setEffStep('idle')
  }

  const lockPositions = () => {
    if (!canLock) return
    setPositionsLocked(true)
    setStreetActions(BLANK_STREETS)
    setActiveStreet('preflop')
    clearPending()
  }

  const unlockPositions = () => {
    setPositionsLocked(false)
    setStreetActions(BLANK_STREETS)
    setBoardCards({ flop: [], turn: [], river: [] })
    setSelectedBoardIdx(null)
    clearPending()
  }

  const switchStreet = (id) => { setActiveStreet(id); clearPending(); setSelectedBoardIdx(null) }

  const pickAction = (type) => {
    const actor = streetState.currentActor
    if (type === 'bet' || type === 'raise' || type === 'allin') {
      setPendingActor(actor); setPendingType(type)
      // All In pre-fills the most this player can put in on this street (their stack behind).
      if (type === 'allin' && Number.isFinite(streetState.maxTo)) setPendingSize(String(streetState.maxTo))
      setAwaitingSize(true)
    } else {
      commitAction(type, actor, null)
    }
  }

  // Sizes are street totals ("raise to"). Entered stacks are hard limits: a size past the
  // actor's stack is clamped and recorded as an all-in; a call for more than they have
  // left is recorded as an all-in call for what they can cover.
  const commitAction = (type, actor, size) => {
    const newAction  = buildAction(streetState, type, actor, size)
    if (!newAction) return   // an all-in without a valid amount is never recorded
    const newActions = [...curActions, newAction]
    setStreetActions(prev => ({ ...prev, [activeStreet]: newActions }))
    clearPending()
    const next = analyzeHand({ ...streetActions, [activeStreet]: newActions }, handCtx)
    if (next.streets[activeStreet].isComplete) {
      const nextIdx = streetOrder.indexOf(activeStreet) + 1
      if (nextIdx < streetOrder.length) setActiveStreet(streetOrder[nextIdx])
    }
  }

  const undoLast = () => {
    setStreetActions(prev => ({ ...prev, [activeStreet]: prev[activeStreet].slice(0, -1) }))
    clearPending()
  }

  const clearLastBoardCard = () => {
    if (boardCards.river.length > 0) {
      setBoardCards(prev => ({...prev, river: []}))
      setStreetActions(prev => ({...prev, river: []}))
      setActiveStreet('river')
    } else if (boardCards.turn.length > 0) {
      setBoardCards(prev => ({...prev, turn: []}))
      setStreetActions(prev => ({...prev, turn: [], river: []}))
      setActiveStreet('turn')
    } else if (boardCards.flop.length > 0) {
      setBoardCards(prev => ({...prev, flop: prev.flop.slice(0, -1), turn: [], river: []}))
      setStreetActions(prev => ({...prev, flop: [], turn: [], river: []}))
      setActiveStreet('flop')
    }
    setSelectedBoardIdx(null)
    clearPending()
  }

  const handleCategoryChange = (cat) => { setCategory(cat); setSelectedPreset(''); setDescription('') }
  const handlePresetSelect   = (p)   => { setSelectedPreset(p); setDescription(p) }

  const resetForm = () => {
    setPosition(''); setNumPlayers(2); setPlayersDealt(DEFAULT_PLAYERS_DEALT)
    setStraddleOn(stakesInit.straddle > 0); setStraddleSeat(defaultStraddleSeat(DEFAULT_PLAYERS_DEALT)); setStraddleAmt(String(stakesInit.straddle || stakesInit.bb * 2 || ''))
    setEffStacks({}); setEffStep('idle'); setEffPlayer(''); setEffAmount('')
    setResult(''); setAmount(''); setNotes('')
    setVillainPositions([]); setPositionsLocked(false)
    setStreetActions(BLANK_STREETS); setActiveStreet('preflop')
    clearPending()
    setKeySpots([])
    setHeroCards([]); setVillainHands({}); setActiveVillain(null); setShowVillainCards(false)
    setBoardCards({ flop: [], turn: [], river: [] })
    setSelectedBoardIdx(null)
    setShowTell(false); setCategory(''); setSelectedPreset('')
    setDescription(''); setConfidence(3); setOutcome('correct')
  }

  const discardDraft = () => { resetForm(); clearDraft(); setDraftBanner(false) }

  const handleSave = (andNext = false) => {
    const liveRead = (showTell && category && description.trim())
      ? { category, finding: description, confidence, outcome }
      : null
    const savedVillainHands = pruneVillainHands(villainHands, villainPositions)
    const effStackValues = Object.values(effStacks).filter(v => v > 0)
    const minEffStack = effStackValues.length ? Math.min(...effStackValues) : 0
    logHand({
      position, heroStack: 0, effStack: minEffStack, effStacks,
      numPlayers, playersDealt, villainPositions,
      straddle: straddleActive ? { seat: straddleSeat, amount: straddleAmount } : null,
      potSize: potSettled.total,
      mainPot: potSettled.main,
      sidePots: potSettled.sides,
      heroCards, villainCards: legacyVillainCards(savedVillainHands, villainPositions), villainHands: savedVillainHands, boardCards,
      streetActions, keySpots: sortKeySpots(pruneKeySpots(keySpots, streetActions)), result,
      ...(hasAmount(result) && cleanAmount(amount) ? { amount: cleanAmount(amount) } : {}),
      notes,
      liveRead,
    })
    clearDraft(); setDraftBanner(false)
    if (andNext) resetForm()
    else navigate('dashboard')
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('dashboard')} className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 text-gray-400 active:bg-gray-700">
          <ChevronLeft size={20} />
        </button>
        <h1 className="text-xl font-bold text-white">Log Hand</h1>
      </div>

      {draftBanner && savedDraft && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-sky-500/40 bg-sky-500/10 px-3 py-2">
          <p className="flex-1 text-xs text-sky-200">Picked up where you left off (saved {new Date(savedDraft.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}).</p>
          <button onClick={discardDraft} className="text-xs font-semibold text-red-300 px-2 py-1 rounded-lg active:bg-red-500/20">Discard</button>
          <button onClick={() => setDraftBanner(false)} className="text-xs font-semibold text-gray-300 px-2 py-1 rounded-lg active:bg-gray-700">OK</button>
        </div>
      )}

      <div className="space-y-5">
        <Field label="Your Hand">
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-gray-900 border border-gray-700 rounded-2xl p-3">
              <CardPicker
                cards={heroCards}
                onChange={setHeroCards}
                usedCards={allUsedCards}
                hideUndo
              />
            </div>
            {heroCards.length > 0 && (
              <button onClick={() => setHeroCards([])}
                className="p-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-500 active:bg-gray-700 active:text-gray-200">
                <RotateCcw size={16} />
              </button>
            )}
          </div>
        </Field>

        <Field label="Your Position">
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(4, tableSeats.length)}, minmax(0, 1fr))` }}>
            {tableSeats.map(p => (
              <button key={p} onClick={() => {
                setPosition(p)
                setVillainPositions(v => v.filter(x => x !== p))
                setEffStacks(es => {
                  const valid = new Set([p, ...villainPositions.filter(x => x !== p)])
                  return Object.fromEntries(Object.entries(es).filter(([k]) => valid.has(k)))
                })
                setEffStep('idle')
                setPositionsLocked(false)
                setStreetActions(BLANK_STREETS)
              }}
                className={`w-full py-3 rounded-xl border text-sm font-semibold transition-colors
                  ${position === p ? `${POSITION_COLORS[p]} border-current` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                {positionLabel(p, playersDealt)}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Players Dealt In">
          <CountStepper value={playersDealt} min={MIN_PLAYERS_DEALT} max={MAX_PLAYERS_DEALT} onChange={changeDealt} />
        </Field>

        <Field label="Players Involved in the Action">
          <div className="flex items-center gap-3 bg-gray-800 border border-gray-700 rounded-xl px-3 py-3">
            <button onClick={() => changeNumPlayers(-1)} className="text-gray-400 active:text-white"><Minus size={16} /></button>
            <span className="flex-1 text-center text-white font-semibold">{numPlayers}</span>
            <button onClick={() => changeNumPlayers(+1)} className="text-gray-400 active:text-white"><Plus size={16} /></button>
          </div>
        </Field>

        {straddleSeats.length > 0 && (
          <Field label="Straddle?">
            <div className="grid grid-cols-2 gap-2">
              {[false, true].map(v => (
                <button key={String(v)} onClick={() => setStraddleOn(v)} disabled={positionsLocked}
                  className={`py-3 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60
                    ${straddleOn === v ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300' : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                  {v ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
            {straddleOn && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-gray-500">Straddle position</p>
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(4, straddleSeats.length)}, minmax(0, 1fr))` }}>
                  {straddleSeats.map(p => (
                    <button key={p} onClick={() => setStraddleSeat(p)} disabled={positionsLocked}
                      className={`w-full py-3 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60
                        ${straddleSeat === p ? `${POSITION_COLORS[p]} border-current` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                      {p}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Straddle amount $</span>
                  <input type="number" inputMode="numeric" value={straddleAmt} onChange={e => setStraddleAmt(e.target.value)} disabled={positionsLocked}
                    className="w-28 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-600 disabled:opacity-60" />
                  {straddleActor && !allPlayers.includes(straddleActor) && (
                    <span className="text-[11px] text-gray-500">not in the hand: dead money</span>
                  )}
                </div>
              </div>
            )}
          </Field>
        )}

        <Field label={`Villain Position${numPlayers > 2 ? 's' : ''} — ${villainPositions.length} of ${numPlayers - 1} selected`}>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(4, tableSeats.length)}, minmax(0, 1fr))` }}>
            {tableSeats.map(p => {
              const isHero     = p === position
              const isSelected = villainPositions.includes(p)
              const canSelect  = !isHero && (isSelected || villainPositions.length < numPlayers - 1)
              return (
                <button key={p}
                  onClick={() => toggleVillainPosition(p)}
                  disabled={positionsLocked || isHero || (!isSelected && !canSelect)}
                  className={`w-full py-3 rounded-xl border text-sm font-semibold transition-colors
                    ${isHero
                      ? 'bg-gray-900 border-gray-800 text-gray-700 cursor-default'
                      : isSelected
                      ? `${POSITION_COLORS[p]} border-current`
                      : canSelect && !positionsLocked
                        ? 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                        : 'bg-gray-800 border-gray-700 text-gray-700 opacity-40 cursor-default'}`}>
                  {positionLabel(p, playersDealt)}
                </button>
              )
            })}
          </div>
        </Field>

        {(() => {
          const allPlayersList = [position, ...villainPositions].filter(Boolean)
          const remaining      = allPlayersList.filter(p => !(p in effStacks))
          const entered        = Object.entries(effStacks)
          const entriesCount   = entered.length
          const totalPlayers   = allPlayersList.length
          if (totalPlayers < 2) return null
          return (
            <Field label={`Effective Stack(s) (optional)${entriesCount ? ` — ${entriesCount}` : ''}`}>
              <div className="bg-gray-900 border border-gray-700 rounded-2xl p-3 space-y-3">
                {entered.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {entered.map(([pos, amt]) => (
                      <span key={pos}
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg border ${POSITION_COLORS[pos] || 'bg-gray-800 border-gray-700 text-gray-300'}`}>
                        {pos === position ? 'Hero' : ''}{pos === position ? ' ' : ''}{pos} · ${amt}
                        <button onClick={() => removeEffStack(pos)} className="ml-0.5 opacity-70 active:opacity-100"><X size={11} /></button>
                      </span>
                    ))}
                  </div>
                )}

                {effStep === 'select' && remaining.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-500">Select a player</p>
                    <div className="flex gap-2">
                      {remaining.map(p => (
                        <button key={p} onClick={() => selectEffPlayer(p)}
                          className={`flex-1 min-w-0 px-2 py-2 rounded-xl border text-sm font-semibold active:opacity-70 ${POSITION_COLORS[p] || 'bg-gray-800 border-gray-700 text-gray-300'}`}>
                          {p === position ? `Hero ${p}` : p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {effStep === 'enter' && effPlayer && (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-500">
                      Stack for <span className="text-white font-semibold">{effPlayer === position ? `Hero ${effPlayer}` : effPlayer}</span>
                    </p>
                    <div className="flex gap-2">
                      <input type="number" inputMode="numeric" value={effAmount}
                        onChange={e => setEffAmount(e.target.value)}
                        placeholder="e.g. 300" autoFocus
                        className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-emerald-600" />
                      <button onClick={saveEffStack}
                        disabled={!(Number(effAmount) > 0)}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white active:bg-emerald-700 disabled:opacity-40">
                        Save
                      </button>
                      <button onClick={() => { setEffPlayer(''); setEffAmount(''); setEffStep('idle') }}
                        className="px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-800 border border-gray-700 text-gray-300">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {effStep === 'idle' && remaining.length > 0 && (
                  <button onClick={() => setEffStep('select')}
                    className="w-full py-2 rounded-xl text-xs font-semibold bg-gray-800 border border-gray-700 text-gray-400 active:bg-gray-700">
                    {entered.length === 0 ? '+ Add effective stack' : '+ Add another'}
                  </button>
                )}
              </div>
            </Field>
          )
        })()}

        {!positionsLocked ? (
          <button onClick={lockPositions} disabled={!canLock}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border text-sm font-semibold
              disabled:opacity-40 disabled:bg-gray-800 disabled:border-gray-700 disabled:text-gray-600
              bg-emerald-600/20 border-emerald-500/40 text-emerald-400">
            <Lock size={15} />
            Begin Action
          </button>
        ) : (
          <button onClick={unlockPositions}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-2xl border text-xs font-semibold bg-amber-600/20 border-amber-500/40 text-amber-400 active:bg-amber-600/30">
            <Unlock size={13} />
            Undo Position(s)
          </button>
        )}

        {positionsLocked && (
          <Field label="Action">
            <div className="bg-gray-900 border border-gray-700 rounded-2xl p-3 space-y-3">

              <div className="flex items-center gap-2">
                <div className="flex gap-1 flex-1">
                  {STREETS.map(s => {
                    const hasActions = streetActions[s.id].length > 0
                    return (
                      <button key={s.id} onClick={() => switchStreet(s.id)}
                        className={`flex-1 py-3 text-xs font-semibold rounded-lg transition-colors
                          ${activeStreet === s.id
                            ? 'bg-emerald-600 text-white'
                            : hasActions ? 'bg-gray-700 text-emerald-400' : 'bg-gray-800 text-gray-500'}`}>
                        {s.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {activeStreet !== 'preflop' && (
                <div className="border-t border-gray-800 pt-2 space-y-2">
                  <div className="flex items-stretch gap-1">
                    {[['flop',0],['flop',1],['flop',2],'div',['turn',0],'div',['river',0]].map((item, i) => {
                      if (item === 'div') return <div key={i} className="w-px bg-gray-700 mx-1 self-stretch" />
                      const [st, idx] = item
                      const card = boardCards[st][idx]
                      const isPicking = pickingBoard?.street === st && pickingBoard?.idx === idx
                      const isSelected = selectedBoardIdx?.street === st && selectedBoardIdx?.idx === idx
                      const suit = card?.suit ? SUIT_BY_ID[card.suit] : null
                      const locked = !card && !isPicking && !(
                        st === 'flop' ||
                        (st === 'turn' && boardCards.flop.length === 3 && flopActionsComplete) ||
                        (st === 'river' && boardCards.turn.length === 1 && turnActionsComplete)
                      )
                      return (
                        <div key={`${st}${idx}`} onClick={() => handleBoardCardClick(st, idx)}
                          className={`flex-1 h-28 rounded-lg border-2 flex flex-col items-center justify-center transition-all cursor-pointer
                            ${card ? 'bg-gray-800' : 'bg-gray-900 border-dashed'}
                            ${isSelected ? 'border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.5)]' : card ? 'border-gray-600' : locked ? 'border-gray-800 opacity-30' : 'border-gray-600'}`}>
                          {card
                            ? <><span className="text-sm font-bold text-white leading-none">{card.rank}</span>
                                {suit ? (
                                  <span className={`text-sm leading-tight ${suit.cls}`}>{suit.sym}</span>
                                ) : (
                                  <span className="text-sm leading-tight text-gray-500">?</span>
                                )}</>
                            : <span className={`text-xs font-bold ${isPicking ? 'text-emerald-500' : 'text-gray-700'}`}>?</span>}
                        </div>
                      )
                    })}
                    {(boardCards.flop.length > 0 || boardCards.turn.length > 0 || boardCards.river.length > 0) && (
                      <button onClick={clearLastBoardCard}
                        className="ml-1.5 p-1.5 rounded-lg border border-gray-700 bg-gray-800 text-gray-500 active:bg-gray-700 active:text-gray-200">
                        <RotateCcw size={12} />
                      </button>
                    )}
                  </div>
                  {(pickingBoard || (selectedBoardIdx && boardCards[selectedBoardIdx.street][selectedBoardIdx.idx])) && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-7 gap-1">
                        {RANKS.map(r => (
                          <button key={r} onClick={() => handleBoardRankClick(r)}
                            className={`py-2.5 rounded-lg text-xs font-bold transition-colors
                              bg-gray-800 text-gray-300 active:bg-gray-700`}>
                            {r}
                          </button>
                        ))}
                      </div>
                      {(() => {
                        const street = boardActiveStreet
                        if (!street) return null
                        const arr = boardCards[street]
                        // Prefer selected card (even if it has a suit), else first suitless
                        let targetIdx = selectedBoardIdx?.street === street ? selectedBoardIdx.idx : -1
                        if (targetIdx === -1 || !arr[targetIdx]) {
                          targetIdx = findFirstBoardSuitless(arr)
                        }
                        if (targetIdx === -1 || !arr[targetIdx]) return null
                        const targetCard = arr[targetIdx]
                        return (
                          <div className="flex gap-2">
                            {SUITS.map(s => {
                              const isCurrent = targetCard.suit === s.id
                              const usedByOther = !isCurrent && allUsedCards.some(c => c.rank === targetCard.rank && c.suit === s.id)
                              return (
                                <button key={s.id} onClick={() => !usedByOther && handleBoardSuitClick(s.id)}
                                  disabled={usedByOther}
                                  className={`flex-1 py-3 rounded-xl border text-2xl transition-colors
                                    ${usedByOther ? 'opacity-25 bg-gray-800 border-gray-700 cursor-default'
                                      : isCurrent
                                        ? `bg-gray-700 border-emerald-500 ${s.cls}`
                                        : `bg-gray-800 border-gray-600 ${s.cls} active:bg-gray-700`}`}>
                                  {s.sym}
                                </button>
                              )
                            })}
                          </div>
                        )
                      })()}
                    </div>
                  )}
                  {!boardReady && (
                    <div className="flex justify-end">
                      <div className="shrink-0 text-right">
                        {hasAllIns && potSettled.sides.length > 0 ? (
                          <>
                            <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-none">Main</div>
                            <div className="text-lg font-bold text-emerald-400">${potSettled.main}</div>
                            {potSettled.sides.map((s, i) => (
                              <div key={i}>
                                <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-none">Side {i + 1}</div>
                                <div className="text-lg font-bold text-yellow-400">${s}</div>
                              </div>
                            ))}
                          </>
                        ) : (
                          <>
                            <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-none">Pot</div>
                            <div className="text-2xl font-bold text-emerald-400">${potSettled.total}</div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {streetState.runout && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200/90">
                  {runoutMessage(activeStreet, boardReady)}
                </div>
              )}

              {curActions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 items-center">
                  {curActions.map((a, i) => {
                    const starred = isKeySpot(keySpots, activeStreet, i)
                    return (
                      <span key={i} className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded border text-xs font-medium
                        ${starred ? 'ring-1 ring-amber-400' : ''}
                        ${a.type === 'allin' ? 'bg-amber-600/30 text-amber-300 border-amber-500/50' : getActorCls(a.actor)}`}>
                        {getActorLabel(a.actor)}: {a.type === 'allin' ? `ALL IN $${a.size}` : `${compoundLabel(curActions, i)}${a.size ? ` $${a.size}` : ''}${a.allIn ? ' · all-in' : ''}`}
                        <button onClick={() => setKeySpots(prev => toggleKeySpot(prev, activeStreet, i))}
                          title={starred ? 'Unmark key spot' : 'Mark as the key spot to review'}
                          className="p-1 -my-0.5 rounded active:bg-black/20">
                          <Star size={13} className={starred ? 'text-amber-400 fill-amber-400' : 'text-gray-500'} />
                        </button>
                      </span>
                    )
                  })}
                  <button onClick={undoLast} className="ml-1 p-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-500 active:bg-gray-700 active:text-gray-200">
                    <RotateCcw size={18} />
                  </button>
                </div>
              )}

              {streetState.foldedPlayers.size > 0 && (
                <div className="flex gap-1 flex-wrap">
                  {[...streetState.foldedPlayers].map(p => (
                    <span key={p} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700 text-gray-600 line-through">
                      {getActorLabel(p)}
                    </span>
                  ))}
                </div>
              )}

              {boardReady && awaitingSize && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded border text-xs font-medium shrink-0 ${getActorCls(pendingActor)}`}>
                      {getActorLabel(pendingActor)}
                    </span>
                    <span className="text-gray-400 text-sm capitalize">{pendingType === 'allin' ? 'all in' : pendingType}</span>
                    {Number.isFinite(streetState.maxTo) && (
                      <span className="text-xs text-gray-500">max ${streetState.maxTo}</span>
                    )}
                    {pendingType === 'allin' && !Number.isFinite(streetState.maxTo) && (
                      <span className="text-xs text-amber-300/80">enter the all-in amount</span>
                    )}
                    {curActions.length === 0 && (
                      <button onClick={clearPending}
                        className="p-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-500 active:bg-gray-700 active:text-gray-200">
                        <RotateCcw size={13} />
                      </button>
                    )}
                  </div>
                  {isPreflop ? (
                    <div className="grid grid-cols-6 gap-1">
                      {[2,3,4,5,8,10].map(mult => {
                        const val = String(Math.min(Math.round(preflopLastAgg * mult), streetState.maxTo))
                        return (
                          <button key={mult}
                            onClick={() => setPendingSize(val)}
                            className={`py-2 rounded-lg text-xs font-bold transition-colors
                              ${pendingSize === val ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-300 active:bg-gray-700'}`}>
                            {mult}x
                          </button>
                        )
                      })}
                    </div>
                  ) : (() => {
                    const allPresets = [[25,0.25],[33,0.33],[50,0.50],[66,0.66],[75,0.75],[100,1.00],[150,1.50]]
                    const validPresets = allPresets.filter(([, mult]) => !computedPot || Math.round(computedPot * mult) >= bb)
                    const bbFiltered = validPresets.length < allPresets.length
                    const bbVal = String(bb)
                    const buttons = [
                      ...(bbFiltered && bb > 0 ? [{ key: 'bb', label: `$${bb}`, val: bbVal }] : []),
                      ...validPresets.map(([pct, mult]) => ({
                        key: pct,
                        label: `${pct}%`,
                        val: computedPot > 0 ? String(Math.min(Math.round(computedPot * mult), streetState.maxTo)) : ''
                      }))
                    ]
                    return (
                      <div className={`grid gap-1`} style={{ gridTemplateColumns: `repeat(${buttons.length}, minmax(0, 1fr))` }}>
                        {buttons.map(({ key, label, val }) => (
                          <button key={key}
                            onClick={() => setPendingSize(val)}
                            disabled={!val}
                            className={`py-2 rounded-lg text-xs font-bold transition-colors
                              ${pendingSize === val && val ? 'bg-emerald-600 text-white' : key === 'bb' ? 'bg-gray-700 text-emerald-300 active:bg-gray-600' : 'bg-gray-800 text-gray-300 active:bg-gray-700'}
                              disabled:opacity-30`}>
                            {label}
                          </button>
                        ))}
                      </div>
                    )
                  })()}
                  <div className="flex gap-2 items-center">
                    <input
                      type="number" inputMode="numeric" value={pendingSize}
                      onChange={e => setPendingSize(e.target.value)}
                      placeholder={pendingType === 'allin' ? 'all-in amount' : 'custom'}
                      className="w-48 bg-gray-800 border border-gray-700 rounded-xl px-3 py-3 text-white text-sm focus:outline-none focus:border-emerald-600"
                      autoFocus
                    />
                    <button onClick={() => commitAction(pendingType, pendingActor, pendingSize)}
                      disabled={!(Number(pendingSize) > 0) || (pendingType === 'allin' && !(Number(pendingSize) > (streetState.streetCommit[pendingActor] || 0)))}
                      className="px-8 py-3.5 bg-emerald-600 text-white text-xl font-bold rounded-xl disabled:opacity-40 disabled:cursor-not-allowed active:bg-emerald-700 ml-auto">
                      Add
                    </button>
                    <div className="shrink-0 flex items-baseline gap-1.5">
                      <span className="text-sm text-gray-500 font-medium">Pot</span>
                      <span className="text-2xl font-bold text-emerald-400">${computedPot}</span>
                    </div>
                  </div>
                </div>
              )}

              {boardReady && !awaitingSize && !streetState.isComplete && streetState.currentActor && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-4 py-1.5 rounded-xl border text-sm font-bold ${getActorCls(streetState.currentActor)}`}>
                      {getActorLabel(streetState.currentActor)}
                    </span>
                    <span className="text-gray-500 text-sm">to act</span>
                  </div>
                  <div className="flex gap-2 items-center">
                    {streetState.availableActions.map(t => (
                      <button key={t} onClick={() => pickAction(t)}
                        className="flex-1 py-2.5 rounded-xl border bg-gray-800 border-gray-600 text-white text-sm font-semibold capitalize active:bg-gray-700">
                        {t === 'call' && streetState.toCall > 0
                          ? `Call $${streetState.callAmount}${streetState.callAmount < streetState.toCall ? ' (all-in)' : ''}`
                          : t}
                      </button>
                    ))}
                    {streetState.canAllIn && (
                      <button onClick={() => pickAction('allin')}
                        className="py-2.5 px-3 rounded-xl border bg-amber-600/20 border-amber-500/50 text-amber-300 text-sm font-semibold active:bg-amber-600/40">
                        All In
                      </button>
                    )}
                    <div className="shrink-0 text-right">
                      {hasAllIns ? (
                        <>
                          <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-none">Main</div>
                          <div className="text-lg font-bold text-emerald-400">${potBreakdown.main}</div>
                          {potBreakdown.sides.map((s, i) => (
                            <div key={i}>
                              <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-none">Side {i + 1}</div>
                              <div className="text-lg font-bold text-yellow-400">${s}</div>
                            </div>
                          ))}
                        </>
                      ) : (
                        <>
                          <div className="text-[10px] text-gray-500 uppercase tracking-wider leading-none">Pot</div>
                          <div className="text-2xl font-bold text-emerald-400">${computedPot}</div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}


            </div>
          </Field>
        )}

        <Field label="Result">
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {['won', 'lost', 'chopped', 'folded'].map(r => {
                const s = RESULT_STYLES[r]
                return (
                  <button key={r} onClick={() => { setResult(r); if (!hasAmount(r)) setAmount('') }}
                    className={`py-3 rounded-xl font-semibold text-sm border transition-colors
                      ${result === r ? `${s.bg} text-white border-transparent` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                    {s.label}
                  </button>
                )
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['bluff-success', 'bluff-fail'].map(r => {
                const s = RESULT_STYLES[r]
                return (
                  <button key={r} onClick={() => { setResult(r); if (!hasAmount(r)) setAmount('') }}
                    className={`py-2.5 rounded-xl font-semibold text-sm border transition-colors
                      ${result === r ? `${s.bg} text-white border-transparent` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>
        </Field>

        {hasAmount(result) && (
          <Field label={amountKind(result) === 'win' ? 'How much did you win? (optional)' : 'How much did you lose? (optional)'}>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-lg">$</span>
              <input type="number" inputMode="decimal" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="amount"
                className="flex-1 min-w-0 bg-gray-800 border border-gray-700 rounded-xl px-3 py-3 text-white text-base" />
              {suggestAmount(result, analysis, position) != null && cleanAmount(amount) !== suggestAmount(result, analysis, position) && (
                <button type="button" onClick={() => setAmount(String(suggestAmount(result, analysis, position)))}
                  className="px-3 py-3 rounded-xl border border-emerald-500/40 bg-emerald-600/15 text-emerald-300 text-sm font-semibold active:bg-emerald-600/30 whitespace-nowrap">
                  Use ${suggestAmount(result, analysis, position)}
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1.5">{result === 'folded' ? 'Everything you put in before folding, blinds included.' : 'Net of what you put in.'} The button works it out from the actions you logged.</p>
          </Field>
        )}


        <div className="border-t border-dashed border-gray-700/70" />

        <button onClick={() => setShowTell(t => !t)}
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition-colors
            ${showTell ? 'bg-blue-600/20 border-blue-500/40 text-blue-400' : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
          {showTell ? <EyeOff size={16} /> : <Eye size={16} />}
          {showTell ? 'Remove Live Read' : 'Add Live Read'}
        </button>

        {showTell && (
          <div className="space-y-4 bg-gray-900 border border-blue-500/20 rounded-2xl p-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Tell Category</label>
              <div className="flex flex-wrap gap-2">
                {TELL_CATEGORIES.map(cat => (
                  <button key={cat.id} onClick={() => handleCategoryChange(cat.id)}
                    className={`px-3 py-2 rounded-xl border text-sm font-medium transition-colors
                      ${category === cat.id ? `${cat.color} border-current` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {presets.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">Quick Presets</label>
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                  {presets.map(p => (
                    <button key={p} onClick={() => handlePresetSelect(p)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors
                        ${selectedPreset === p ? `${TELL_CATEGORY_COLOR[category]} border-current` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Description</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Describe the tell..." rows={2}
                maxLength={500}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Confidence</label>
              <div className="flex gap-3">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} onClick={() => setConfidence(n)}
                    className={`text-2xl transition-transform active:scale-110 ${n <= confidence ? 'text-yellow-400' : 'text-gray-700'}`}>
                    ★
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Outcome</label>
              <div className="flex gap-2">
                {OUTCOMES.map(o => (
                  <button key={o.id} onClick={() => setOutcome(o.id)}
                    className={`flex-1 py-2 rounded-xl border text-sm font-semibold transition-colors
                      ${outcome === o.id ? o.cls : 'bg-gray-800 border-gray-700 text-gray-500'}`}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div>
          <button onClick={() => {
              const open = !showVillainCards
              setShowVillainCards(open)
              if (open) setActiveVillain(a => a && villainPositions.includes(a) ? a : nextVillainNeedingCards(villainPositions, villainHands) || villainPositions[0] || null)
            }}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-colors
              ${showVillainCards ? 'bg-purple-600/20 border-purple-500/40 text-purple-400' : 'bg-gray-800 border-gray-700 text-gray-500 active:bg-gray-700'}`}>
            {showVillainCards ? <EyeOff size={15} /> : <Eye size={15} />}
            {showVillainCards ? 'Hide Villain Hands' : `Add Villain Hand${villainPositions.length > 1 ? 's' : ''} (optional)`}
          </button>
          {showVillainCards && (
            <div className="mt-3 w-full bg-gray-900 border border-gray-700 rounded-2xl p-3 space-y-3">
              {villainPositions.length === 0 ? (
                <p className="text-xs text-gray-500">Select the villain position(s) above first, then enter each villain's hand here.</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {villainPositions.map(p => {
                      const cards = villainHands[p] || []
                      const active = p === activeVillain
                      return (
                        <button key={p} onClick={() => setActiveVillain(p)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-semibold transition-colors
                            ${active ? 'border-purple-400 bg-purple-600/20 text-purple-300' : 'border-gray-700 bg-gray-800 text-gray-400 active:bg-gray-700'}`}>
                          <span>{p}</span>
                          {cards.length > 0 ? (
                            <span className="flex gap-1">
                              {cards.map((c, i) => {
                                const suit = c.suit ? SUIT_BY_ID[c.suit] : null
                                return <span key={i} className="text-white">{c.rank}<span className={suit?.cls || 'text-gray-500'}>{suit?.sym || '?'}</span></span>
                              })}
                            </span>
                          ) : <span className="text-xs font-normal text-gray-600">add hand</span>}
                          {isCompleteHand(cards) && <span className="text-emerald-400 text-xs">✓</span>}
                        </button>
                      )
                    })}
                  </div>
                  {activeVillain && villainPositions.includes(activeVillain) && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs text-gray-500">Cards for <span className="text-white font-semibold">{activeVillain}</span> <span className="text-gray-600">· optional, skip if unknown</span></p>
                        <button onClick={() => {
                            const following = nextVillainNeedingCards(villainPositions, villainHands, activeVillain)
                            if (following) setActiveVillain(following); else setShowVillainCards(false)
                          }}
                          className="px-3 py-1 rounded-lg border border-gray-700 bg-gray-800 text-xs font-semibold text-gray-300 active:bg-gray-700">
                          {nextVillainNeedingCards(villainPositions, villainHands, activeVillain) ? 'Skip →' : 'Done'}
                        </button>
                      </div>
                      <CardPicker
                        key={activeVillain}
                        cards={villainHands[activeVillain] || []}
                        usedCards={[...heroCards, ...villainCardsExcept(villainHands, activeVillain), ...Object.values(boardCards).flat()]}
                        onChange={cards => {
                          const next = { ...villainHands, [activeVillain]: cards }
                          setVillainHands(next)
                          // One villain at a time: when this hand is finished, move on to the next one still missing cards.
                          if (isCompleteHand(cards)) {
                            const following = nextVillainNeedingCards(villainPositions, next, activeVillain)
                            if (following) setActiveVillain(following)
                          }
                        }}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <Field label="Notes (optional)">
          <textarea value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Reads, decision rationale, mistakes..."
            rows={2}
            maxLength={5000}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600 resize-none"
          />
        </Field>
      </div>

      <div className="mt-6">
        <button onClick={() => handleSave(false)} disabled={!canSave}
          className="w-full bg-emerald-600 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-3.5 rounded-2xl">
          Save Hand
        </button>
      </div>

      {(() => {
        const sid        = activeSession.id
        const sHands     = getSessionHands(sid)
        const pnl        = sessionPnL(sid)
        const withTells  = getHandsWithTells(sid)
        const correct    = withTells.filter(h => h.liveRead?.outcome === 'correct').length
        const resolved   = withTells.filter(h => h.liveRead?.outcome === 'correct' || h.liveRead?.outcome === 'incorrect').length
        const hasPnl     = sHands.some(h => Number(h.amount) > 0)
        if (!sHands.length) return null
        return (
          <div className="mt-4 flex gap-3 text-center">
            <div className="flex-1 bg-gray-900 border border-gray-800 rounded-xl py-2.5 px-3">
              <div className="text-xs text-gray-500 mb-0.5">Hands</div>
              <div className="text-lg font-bold text-white">{sHands.length}</div>
            </div>
            {hasPnl && (
              <div className="flex-1 bg-gray-900 border border-gray-800 rounded-xl py-2.5 px-3">
                <div className="text-xs text-gray-500 mb-0.5">Session P&amp;L</div>
                <div className={`text-lg font-bold ${pnl > 0 ? 'text-emerald-400' : pnl < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                  {pnl > 0 ? '+' : ''}{pnl === 0 ? '—' : `$${Math.abs(pnl)}`}
                </div>
              </div>
            )}
            {resolved > 0 && (
              <div className="flex-1 bg-gray-900 border border-gray-800 rounded-xl py-2.5 px-3">
                <div className="text-xs text-gray-500 mb-0.5">Reads</div>
                <div className="text-lg font-bold text-white">{correct}/{resolved}</div>
              </div>
            )}
          </div>
        )
      })()}
    </div>
  )
}

// Typeable number with − / + buttons. Typing commits as soon as the text is a valid number in range;
// leaving the box (or pressing Enter) snaps anything else back to a valid value.
function CountStepper({ value, min, max, onChange }) {
  const [text, setText] = useState(String(value))
  useEffect(() => { setText(String(value)) }, [value])
  const settle = () => { const n = clampCount(text, min, max, value); onChange(n); setText(String(n)) }
  const step = (d) => onChange(clampCount(value + d, min, max, value))
  return (
    <div className="flex items-center gap-3 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2">
      <button onClick={() => step(-1)} disabled={value <= min} className="p-1 text-gray-400 active:text-white disabled:opacity-30"><Minus size={16} /></button>
      <input
        type="number" inputMode="numeric" min={min} max={max} value={text}
        onChange={e => {
          setText(e.target.value)
          const n = Number(e.target.value)
          if (e.target.value !== '' && Number.isInteger(n) && n >= min && n <= max) onChange(n)
        }}
        onBlur={settle}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
        className="flex-1 min-w-0 bg-transparent text-center text-white font-semibold focus:outline-none"
      />
      <button onClick={() => step(+1)} disabled={value >= max} className="p-1 text-gray-400 active:text-white disabled:opacity-30"><Plus size={16} /></button>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-400 mb-2">{label}</label>
      {children}
    </div>
  )
}

