import { useState, useEffect } from 'react'
import { ChevronLeft, Plus, Minus, Eye, EyeOff, RotateCcw, Lock, Unlock, X } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { POSITIONS, POSITION_COLORS, RESULT_STYLES, TELL_CATEGORIES, TELL_CATEGORY_COLOR } from '../constants/gameConstants.js'
import { TELL_PRESETS } from '../constants/tellPresets.js'
import { getStreetState, compoundLabel, computePot, computePots } from '../utils/pokerUtils.js'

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

const RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2']
const SUITS = [
  { id: 's', sym: '♠', cls: 'text-gray-200'    },
  { id: 'h', sym: '♥', cls: 'text-red-400'     },
  { id: 'd', sym: '♦', cls: 'text-red-400'     },
  { id: 'c', sym: '♣', cls: 'text-emerald-400' },
]

export default function HandLogger({ navigate }) {
  const { logHand, activeSession, getSessionHands, getHandsWithTells, sessionPnL } = usePoker()

  const [position, setPosition]     = useState('')
  const [numPlayers, setNumPlayers] = useState(2)
  const [effStacks, setEffStacks]   = useState({})        // { POS: amount }
  const [effStep, setEffStep]       = useState('select')  // 'select' | 'enter' | 'ask' | 'done'
  const [effPlayer, setEffPlayer]   = useState('')
  const [effAmount, setEffAmount]   = useState('')
  const [result, setResult]         = useState('')
  const [notes, setNotes]           = useState('')

  const [villainPositions, setVillainPositions] = useState([])
  const [positionsLocked, setPositionsLocked]   = useState(false)

  const [streetActions, setStreetActions] = useState(BLANK_STREETS)
  const [activeStreet, setActiveStreet]   = useState('preflop')
  const [awaitingSize, setAwaitingSize]   = useState(false)
  const [pendingType, setPendingType]     = useState(null)
  const [pendingActor, setPendingActor]   = useState(null)
  const [pendingSize, setPendingSize]     = useState('')

  const [heroCards, setHeroCards]               = useState([])
  const [villainCards, setVillainCards]         = useState([])
  const [showVillainCards, setShowVillainCards]     = useState(false)
  const [boardCards, setBoardCards]                 = useState({ flop: [], turn: [], river: [] })
  const [pickingBoardRank, setPickingBoardRank]     = useState(null)
  const [allInPlayers, setAllInPlayers]             = useState({})

  useEffect(() => { setPickingBoardRank(null) }, [activeStreet, boardCards.flop.length, boardCards.turn.length, boardCards.river.length])

  const [showTell, setShowTell]             = useState(false)
  const [category, setCategory]             = useState('')
  const [selectedPreset, setSelectedPreset] = useState('')
  const [description, setDescription]       = useState('')
  const [confidence, setConfidence]         = useState(3)
  const [outcome, setOutcome]               = useState('correct')

  if (!activeSession) { navigate('dashboard'); return null }

  const allPlayers    = [position, ...villainPositions].filter(Boolean)
  const canLock       = position && villainPositions.length === numPlayers - 1
  const curActions    = streetActions[activeStreet]
  const isPreflop     = activeStreet === 'preflop'

  const streetOrder   = ['preflop', 'flop', 'turn', 'river']
  const prevFolds     = (() => {
    const f = new Set()
    streetOrder.slice(0, streetOrder.indexOf(activeStreet)).forEach(s =>
      streetActions[s].filter(a => a.type === 'fold').forEach(a => f.add(a.actor))
    )
    return f
  })()

  const allInSet      = new Set(Object.keys(allInPlayers))
  const streetState   = (positionsLocked && allPlayers.length >= 2)
    ? getStreetState(curActions, allPlayers, isPreflop, new Set([...prevFolds, ...allInSet]))
    : { currentActor: null, availableActions: [], isComplete: false, foldedPlayers: new Set() }

  const getActorLabel  = (pos) => {
    if (pos === position) return numPlayers <= 2 ? 'Hero' : `Hero (${pos})`
    return numPlayers <= 2 ? 'Villain' : pos
  }
  const getActorCls    = (pos) => pos === position ? HERO_CLS : VILLAIN_CLS

  const allUsedCards  = [...heroCards, ...villainCards, ...Object.values(boardCards).flat()]
  const boardReady    = activeStreet === 'preflop' || (boardCards[activeStreet]?.length || 0) >= BOARD_CARD_COUNT[activeStreet]
  const stakeParts    = (activeSession?.stakes || '').split('/').map(Number)
  const sb            = (stakeParts[0] > 0 ? stakeParts[0] : 0)
  const bb            = (stakeParts[1] > 0 ? stakeParts[1] : 0)
  const computedPot     = computePot(streetActions, sb, bb)
  const potBreakdown    = computePots(streetActions, sb, bb, allInPlayers)
  const preflopLastAgg  = streetActions.preflop.reduce(
    (agg, a) => (a.type === 'bet' || a.type === 'raise' || a.type === 'allin') ? (a.size || agg) : agg, bb)

  const flopActionsComplete = positionsLocked && (() => {
    if (!streetActions.flop.length) return false
    const pf = new Set(streetActions.preflop.filter(a => a.type === 'fold').map(a => a.actor))
    return getStreetState(streetActions.flop, allPlayers, false, pf).isComplete
  })()
  const turnActionsComplete = positionsLocked && (() => {
    if (!streetActions.turn.length) return false
    const pf = new Set([...streetActions.preflop, ...streetActions.flop].filter(a => a.type === 'fold').map(a => a.actor))
    return getStreetState(streetActions.turn, allPlayers, false, pf).isComplete
  })()
  const pickingBoard = (() => {
    if (!positionsLocked || activeStreet === 'preflop') return null
    if (activeStreet === 'flop' && boardCards.flop.length < 3) return { street: 'flop', idx: boardCards.flop.length }
    if (activeStreet === 'turn' && !boardCards.turn.length && boardCards.flop.length === 3 && flopActionsComplete) return { street: 'turn', idx: 0 }
    if (activeStreet === 'river' && !boardCards.river.length && boardCards.turn.length === 1 && turnActionsComplete) return { street: 'river', idx: 0 }
    return null
  })()

  const presets  = category ? (TELL_PRESETS[category] || []) : []
  const canSave  = position && result

  const clearPending = () => { setAwaitingSize(false); setPendingType(null); setPendingActor(null); setPendingSize('') }
  const hasAllIns    = Object.keys(allInPlayers).length > 0

  const toggleVillainPosition = (pos) => {
    if (positionsLocked) return
    setVillainPositions(prev => {
      if (prev.includes(pos)) {
        setEffStacks(es => { const n = { ...es }; delete n[pos]; return n })
        return prev.filter(p => p !== pos)
      }
      return prev.length < numPlayers - 1 ? [...prev, pos] : prev
    })
    setEffStep('select')
  }

  const changeNumPlayers = (delta) => {
    const next = Math.max(2, Math.min(5, numPlayers + delta))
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
    setEffStep('select')
    setStreetActions(BLANK_STREETS)
    setBoardCards({ flop: [], turn: [], river: [] })
    setPickingBoardRank(null)
    setActiveStreet('preflop')
    setAllInPlayers({})
    clearPending()
  }

  const selectEffPlayer  = (pos) => { setEffPlayer(pos); setEffAmount(String(effStacks[pos] || '')); setEffStep('enter') }
  const saveEffStack     = () => {
    const amt = Number(effAmount) || 0
    if (!effPlayer || amt <= 0) return
    const next = { ...effStacks, [effPlayer]: amt }
    setEffStacks(next)
    setEffPlayer(''); setEffAmount('')
    const total = [position, ...villainPositions].filter(Boolean).length
    setEffStep(Object.keys(next).length >= total ? 'done' : 'ask')
  }
  const removeEffStack   = (pos) => {
    setEffStacks(es => { const n = { ...es }; delete n[pos]; return n })
    setEffStep('select')
  }
  const answerAnother    = (yes) => {
    if (yes) setEffStep('select')
    else setEffStep('done')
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
    setPickingBoardRank(null)
    setAllInPlayers({})
    clearPending()
  }

  const switchStreet = (id) => { setActiveStreet(id); clearPending(); setPickingBoardRank(null) }

  const pickAction = (type) => {
    const actor = streetState.currentActor
    if (type === 'bet' || type === 'raise' || type === 'allin') {
      setPendingActor(actor); setPendingType(type)
      if (type === 'allin' && effStacks[actor]) {
        setPendingSize(String(effStacks[actor]))
      }
      setAwaitingSize(true)
    } else {
      commitAction(type, actor, null)
    }
  }

  const commitAction = (type, actor, size) => {
    const newAction  = { actor, type, size: size ? Number(size) : null }
    const newActions = [...curActions, newAction]
    setStreetActions(prev => ({ ...prev, [activeStreet]: newActions }))
    if (type === 'allin') {
      setAllInPlayers(prev => ({ ...prev, [actor]: Number(size) || 0 }))
    }
    clearPending()
    const newAllInSet = type === 'allin' ? new Set([...allInSet, actor]) : allInSet
    const newState   = getStreetState(newActions, allPlayers, isPreflop, new Set([...prevFolds, ...newAllInSet]))
    if (newState.isComplete) {
      const nextIdx = streetOrder.indexOf(activeStreet) + 1
      if (nextIdx < streetOrder.length) setActiveStreet(streetOrder[nextIdx])
    }
  }

  const undoLast = () => {
    setStreetActions(prev => ({ ...prev, [activeStreet]: prev[activeStreet].slice(0, -1) }))
    clearPending()
  }

  const addBoardCard = (rank, suitId) => {
    const { street } = pickingBoard
    setBoardCards(prev => ({...prev, [street]: [...prev[street], {rank, suit: suitId}]}))
    setPickingBoardRank(null)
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
    setPickingBoardRank(null)
    clearPending()
  }

  const handleCategoryChange = (cat) => { setCategory(cat); setSelectedPreset(''); setDescription('') }
  const handlePresetSelect   = (p)   => { setSelectedPreset(p); setDescription(p) }

  const resetForm = () => {
    setPosition(''); setNumPlayers(2)
    setEffStacks({}); setEffStep('select'); setEffPlayer(''); setEffAmount('')
    setResult(''); setNotes('')
    setVillainPositions([]); setPositionsLocked(false)
    setStreetActions(BLANK_STREETS); setActiveStreet('preflop')
    clearPending()
    setHeroCards([]); setVillainCards([]); setShowVillainCards(false)
    setBoardCards({ flop: [], turn: [], river: [] })
    setPickingBoardRank(null)
    setAllInPlayers({})
    setShowTell(false); setCategory(''); setSelectedPreset('')
    setDescription(''); setConfidence(3); setOutcome('correct')
  }

  const handleSave = (andNext = false) => {
    const liveRead = (showTell && category && description.trim())
      ? { category, finding: description, confidence, outcome }
      : null
    const effStackValues = Object.values(effStacks).filter(v => v > 0)
    const minEffStack = effStackValues.length ? Math.min(...effStackValues) : 0
    logHand({
      position, heroStack: 0, effStack: minEffStack, effStacks,
      numPlayers, villainPositions,
      potSize: potBreakdown.total,
      mainPot: potBreakdown.main,
      sidePots: potBreakdown.sides,
      heroCards, villainCards, boardCards,
      streetActions, result, notes,
      liveRead,
    })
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

      <div className="space-y-5">
        <Field label="Your Hand">
          <div className="flex items-center gap-2">
            <div className={heroCards.length === 2
              ? 'inline-flex border border-gray-600 rounded-xl p-2 bg-gray-900'
              : 'flex-1 bg-gray-900 border border-gray-700 rounded-2xl p-3'}>
              <CardPicker
                cards={heroCards}
                onAdd={card => setHeroCards(prev => [...prev, card])}
                onClear={() => setHeroCards([])}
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
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map(p => (
              <button key={p} onClick={() => {
                setPosition(p)
                setVillainPositions(v => v.filter(x => x !== p))
                setEffStacks(es => {
                  const valid = new Set([p, ...villainPositions.filter(x => x !== p)])
                  return Object.fromEntries(Object.entries(es).filter(([k]) => valid.has(k)))
                })
                setEffStep('select')
                setPositionsLocked(false)
                setStreetActions(BLANK_STREETS)
              }}
                className={`px-3 py-3 rounded-xl border text-sm font-semibold transition-colors
                  ${position === p ? `${POSITION_COLORS[p]} border-current` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                {p}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Players in Hand">
          <div className="flex items-center gap-3 bg-gray-800 border border-gray-700 rounded-xl px-3 py-3">
            <button onClick={() => changeNumPlayers(-1)} className="text-gray-400 active:text-white"><Minus size={16} /></button>
            <span className="flex-1 text-center text-white font-semibold">{numPlayers}</span>
            <button onClick={() => changeNumPlayers(+1)} className="text-gray-400 active:text-white"><Plus size={16} /></button>
          </div>
        </Field>

        <Field label={`Villain Position${numPlayers > 2 ? 's' : ''} — ${villainPositions.length} of ${numPlayers - 1} selected`}>
          <div className="flex flex-wrap gap-2">
            {POSITIONS.filter(p => p !== position).map(p => {
              const isSelected = villainPositions.includes(p)
              const canSelect  = isSelected || villainPositions.length < numPlayers - 1
              return (
                <button key={p}
                  onClick={() => toggleVillainPosition(p)}
                  disabled={positionsLocked || (!isSelected && !canSelect)}
                  className={`px-3 py-2 rounded-xl border text-sm font-semibold transition-colors
                    ${isSelected
                      ? `${POSITION_COLORS[p]} border-current`
                      : canSelect && !positionsLocked
                        ? 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                        : 'bg-gray-800 border-gray-700 text-gray-700 opacity-40 cursor-default'}`}>
                  {p}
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
            <Field label={`Effective Stack(s) — ${entriesCount} of ${totalPlayers}`}>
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
                      <button onClick={() => { setEffPlayer(''); setEffAmount(''); setEffStep('select') }}
                        className="px-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-800 border border-gray-700 text-gray-300">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {effStep === 'ask' && remaining.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-400">Enter another effective stack?</p>
                    <div className="flex gap-2">
                      <button onClick={() => answerAnother(true)}
                        className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 active:bg-emerald-600/30">
                        Yes
                      </button>
                      <button onClick={() => answerAnother(false)}
                        className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-800 border border-gray-700 text-gray-300 active:bg-gray-700">
                        No
                      </button>
                    </div>
                  </div>
                )}

                {effStep === 'done' && remaining.length > 0 && (
                  <button onClick={() => setEffStep('select')}
                    className="w-full py-2 rounded-xl text-xs font-semibold bg-gray-800 border border-gray-700 text-gray-400 active:bg-gray-700">
                    + Add another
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
                      const suit = card ? SUITS.find(s => s.id === card.suit) : null
                      const locked = !card && !isPicking && !(
                        st === 'flop' ||
                        (st === 'turn' && boardCards.flop.length === 3 && flopActionsComplete) ||
                        (st === 'river' && boardCards.turn.length === 1 && turnActionsComplete)
                      )
                      return (
                        <div key={`${st}${idx}`}
                          className={`flex-1 h-28 rounded-lg border-2 flex flex-col items-center justify-center transition-colors
                            ${card ? 'bg-gray-800 border-gray-600'
                              : isPicking ? 'bg-gray-900 border-emerald-500'
                              : locked ? 'bg-gray-900 border-dashed border-gray-800 opacity-30'
                              : 'bg-gray-900 border-dashed border-gray-600'}`}>
                          {card
                            ? <><span className="text-sm font-bold text-white leading-none">{card.rank}</span>
                                <span className={`text-sm leading-tight ${suit?.cls}`}>{suit?.sym}</span></>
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
                  {pickingBoard && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-7 gap-1">
                        {RANKS.map(r => (
                          <button key={r} onClick={() => setPickingBoardRank(prev => prev === r ? null : r)}
                            className={`py-2.5 rounded-lg text-xs font-bold transition-colors
                              ${pickingBoardRank === r ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-300 active:bg-gray-700'}`}>
                            {r}
                          </button>
                        ))}
                      </div>
                      {pickingBoardRank && (
                        <div className="flex gap-2">
                          {SUITS.map(s => {
                            const used = allUsedCards.some(c => c.rank === pickingBoardRank && c.suit === s.id)
                            return (
                              <button key={s.id} onClick={() => !used && addBoardCard(pickingBoardRank, s.id)}
                                disabled={used}
                                className={`flex-1 py-3 rounded-xl border text-2xl transition-colors
                                  ${used ? 'opacity-25 bg-gray-800 border-gray-700 cursor-default'
                                    : `bg-gray-800 border-gray-600 ${s.cls} active:bg-gray-700`}`}>
                                {s.sym}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {curActions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 items-center">
                  {curActions.map((a, i) => (
                    <span key={i} className={`px-2 py-0.5 rounded border text-xs font-medium
                      ${a.type === 'allin' ? 'bg-amber-600/30 text-amber-300 border-amber-500/50' : getActorCls(a.actor)}`}>
                      {getActorLabel(a.actor)}: {a.type === 'allin' ? `ALL IN $${a.size}` : `${compoundLabel(curActions, i)}${a.size ? ` $${a.size}` : ''}`}
                    </span>
                  ))}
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
                    <span className="text-gray-400 text-sm capitalize">{pendingType}</span>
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
                        const val = String(Math.round(preflopLastAgg * mult))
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
                        val: computedPot > 0 ? String(Math.round(computedPot * mult)) : ''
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
                      placeholder="custom"
                      className="w-48 bg-gray-800 border border-gray-700 rounded-xl px-3 py-3 text-white text-sm focus:outline-none focus:border-emerald-600"
                      autoFocus
                    />
                    <button onClick={() => commitAction(pendingType, pendingActor, pendingSize)}
                      disabled={!pendingSize}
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
                        {t}
                      </button>
                    ))}
                    {!allInSet.has(streetState.currentActor) && (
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
                  <button key={r} onClick={() => setResult(r)}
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
                  <button key={r} onClick={() => setResult(r)}
                    className={`py-2.5 rounded-xl font-semibold text-sm border transition-colors
                      ${result === r ? `${s.bg} text-white border-transparent` : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'}`}>
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>
        </Field>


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
          <button onClick={() => setShowVillainCards(v => !v)}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-colors
              ${showVillainCards ? 'bg-purple-600/20 border-purple-500/40 text-purple-400' : 'bg-gray-800 border-gray-700 text-gray-500 active:bg-gray-700'}`}>
            {showVillainCards ? <EyeOff size={15} /> : <Eye size={15} />}
            {showVillainCards ? 'Hide Villain Hand' : 'Add Villain Hand'}
          </button>
          {showVillainCards && (
            <div className={`mt-3 ${villainCards.length === 2
              ? 'inline-flex border border-gray-600 rounded-xl p-2 bg-gray-900'
              : 'w-full bg-gray-900 border border-gray-700 rounded-2xl p-3'}`}>
              <CardPicker
                cards={villainCards}
                onAdd={card => setVillainCards(prev => [...prev, card])}
                onClear={() => setVillainCards([])}
                usedCards={allUsedCards}
              />
            </div>
          )}
        </div>

        <Field label="Notes (optional)">
          <textarea value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Reads, decision rationale, mistakes..."
            rows={2}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600 resize-none"
          />
        </Field>
      </div>

      <div className="mt-6 flex gap-3">
        <button onClick={() => handleSave(true)} disabled={!canSave}
          className="flex-1 bg-gray-800 disabled:opacity-40 border border-gray-700 text-white font-semibold py-3.5 rounded-2xl">
          Save + Next
        </button>
        <button onClick={() => handleSave(false)} disabled={!canSave}
          className="flex-1 bg-emerald-600 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-3.5 rounded-2xl">
          Save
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

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-400 mb-2">{label}</label>
      {children}
    </div>
  )
}

function NumberInput({ value, onChange, placeholder }) {
  return (
    <input type="number" inputMode="numeric" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-emerald-600"
    />
  )
}

function CardPicker({ cards, onAdd, onClear, usedCards = [], maxCards = 2, compact = false, hideUndo = false }) {
  const [pickRank, setPickRank] = useState(null)
  const isUsed   = (r, s) => usedCards.some(c => c.rank === r && c.suit === s)
  const addCard  = (rank, suitId) => { onAdd({ rank, suit: suitId }); setPickRank(null) }

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center flex-wrap">
        {Array.from({length: maxCards}).map((_, i) => {
          const card = cards[i]
          const suit = card ? SUITS.find(s => s.id === card.suit) : null
          return (
            <div key={i} className={`${compact ? 'w-10 h-14' : 'w-20 h-28'} rounded-xl border-2 flex flex-col items-center justify-center select-none
              ${card ? 'bg-gray-800 border-gray-500' : 'border-dashed border-gray-700 bg-gray-900'}`}>
              {card ? (
                <>
                  <span className={`${compact ? 'text-base' : 'text-3xl'} font-bold text-white leading-none`}>{card.rank}</span>
                  <span className={`${compact ? 'text-base' : 'text-3xl'} leading-tight ${suit?.cls}`}>{suit?.sym}</span>
                </>
              ) : (
                <span className={`text-gray-700 ${compact ? 'text-base' : 'text-3xl'} font-bold`}>?</span>
              )}
            </div>
          )
        })}
        {cards.length > 0 && !hideUndo && (
          <button onClick={() => { onClear(); setPickRank(null) }}
            className="ml-1 p-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-500 active:bg-gray-700 active:text-gray-200">
            <RotateCcw size={compact ? 12 : 16} />
          </button>
        )}
      </div>

      {cards.length < maxCards && (
        <>
          <div className="grid grid-cols-7 gap-1">
            {RANKS.map(r => (
              <button key={r} onClick={() => setPickRank(prev => prev === r ? null : r)}
                className={`py-2 rounded-lg text-sm font-bold transition-colors
                  ${pickRank === r ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-gray-300 active:bg-gray-700'}`}>
                {r}
              </button>
            ))}
          </div>
          {pickRank && (
            <div className="flex gap-2">
              {SUITS.map(s => {
                const used = isUsed(pickRank, s.id)
                return (
                  <button key={s.id} onClick={() => !used && addCard(pickRank, s.id)}
                    disabled={used}
                    className={`flex-1 py-4 rounded-xl border text-3xl transition-colors
                      ${used
                        ? 'opacity-25 bg-gray-800 border-gray-700 cursor-default'
                        : `bg-gray-800 border-gray-600 ${s.cls} active:bg-gray-700`}`}>
                    {s.sym}
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
