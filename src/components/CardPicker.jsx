import { useState, useEffect } from 'react'
import { RotateCcw } from 'lucide-react'
import { RANK_ROWS, SUITS, SUIT_BY_ID, isCardUsed } from '../constants/cardConstants.js'

/**
 * CardPicker — choose up to `maxCards` cards (rank + optional suit).
 *
 * Card shape: { rank: string, suit: string | null }
 * `cards` is a compact array (no holes), length 0..maxCards.
 *
 * Props:
 *   cards       — current cards
 *   onChange    — (newCards) => void  (full replacement, never partial)
 *   usedCards   — array of cards from elsewhere that should not be re-used
 *   maxCards    — default 2
 *   hideUndo    — hide the internal clear button
 *
 * Behavior:
 *   - Selector starts at slot 0 and tracks which slot the next action targets.
 *   - Click rank: replaces selected card's rank, OR fills the first empty slot.
 *   - Click suit: replaces selected card's suit, OR fills first suitless card.
 *   - Click on a filled slot: makes it the selector.
 *   - Auto-advances selector after filling so two-rank-then-two-suit flows feel natural.
 */
export default function CardPicker({
  cards,
  onChange,
  usedCards = [],
  maxCards = 2,
  hideUndo = false,
}) {
  const [selectedIdx, setSelectedIdx] = useState(0)

  // Build a fixed-length view for stable indexing. cards stays compact externally.
  const slots = Array.from({ length: maxCards }, (_, i) => cards[i] ?? null)

  // Keep selector valid if cards shrink externally (e.g. parent clears).
  useEffect(() => {
    if (selectedIdx >= maxCards || (cards.length === 0 && selectedIdx !== 0)) {
      setSelectedIdx(0)
    }
  }, [cards.length, maxCards, selectedIdx])

  // The card the next suit click will target: selected if it has rank, else first suitless.
  const suitTargetIdx = slots[selectedIdx]
    ? selectedIdx
    : slots.findIndex(s => s && !s.suit)
  const suitTargetCard = suitTargetIdx !== -1 ? slots[suitTargetIdx] : null

  const commit = (nextSlots) => onChange(nextSlots.filter(Boolean))

  const advanceSelector = (nextSlots) => {
    const empty = nextSlots.findIndex(s => !s)
    if (empty !== -1) { setSelectedIdx(empty); return }
    const suitless = nextSlots.findIndex(s => s && !s.suit)
    if (suitless !== -1) setSelectedIdx(suitless)
  }

  const handleRankClick = (rank) => {
    const next = [...slots]
    if (slots[selectedIdx]) {
      // Replace rank, keep suit, no auto-advance (user explicitly chose to replace)
      next[selectedIdx] = { rank, suit: slots[selectedIdx].suit }
      commit(next)
      return
    }
    // Otherwise fill the first empty slot (defensive against stale selectedIdx)
    const emptyIdx = next.findIndex(s => !s)
    if (emptyIdx === -1) return
    next[emptyIdx] = { rank, suit: null }
    commit(next)
    advanceSelector(next)
  }

  const handleSuitClick = (suitId) => {
    if (!suitTargetCard) return
    const next = [...slots]
    const wasSuitless = !suitTargetCard.suit
    next[suitTargetIdx] = { rank: suitTargetCard.rank, suit: suitId }
    commit(next)
    if (wasSuitless) advanceSelector(next)
  }

  const handleSlotClick = (idx) => {
    if (slots[idx]) setSelectedIdx(idx)
  }

  const handleClear = () => {
    onChange([])
    setSelectedIdx(0)
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-3 items-start">
        {/* Cards on the left */}
        <div className="flex gap-2 items-center shrink-0">
          {slots.map((card, i) => (
            <CardSlot
              key={i}
              card={card}
              selected={i === selectedIdx}
              onClick={() => handleSlotClick(i)}
            />
          ))}
          {cards.length > 0 && !hideUndo && (
            <button onClick={handleClear}
              className="p-2 rounded-xl border border-gray-700 bg-gray-800 text-gray-500 active:bg-gray-700 active:text-gray-200">
              <RotateCcw size={16} />
            </button>
          )}
        </div>

        {/* Rank picker on the right */}
        <div className="flex-1 min-w-0 space-y-2">
          {RANK_ROWS.map((row, ri) => (
            <div key={ri} className="flex gap-1">
              {row.map(r => (
                <button key={r} onClick={() => handleRankClick(r)}
                  className="flex-1 py-2.5 rounded-lg text-sm font-bold bg-gray-800 text-gray-300 active:bg-gray-700">
                  {r}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Suit row spans full width */}
      {suitTargetCard && (
        <SuitRow
          targetCard={suitTargetCard}
          usedCards={usedCards}
          onPick={handleSuitClick}
        />
      )}
    </div>
  )
}

function CardSlot({ card, selected, onClick }) {
  const suit = card?.suit ? SUIT_BY_ID[card.suit] : null
  return (
    <div onClick={onClick}
      className={`w-20 h-36 rounded-xl border-2 flex flex-col items-center justify-center select-none cursor-pointer transition-all
        ${card ? 'bg-gray-800' : 'border-dashed border-gray-700 bg-gray-900'}
        ${selected ? 'border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.5)]' : card ? 'border-gray-500' : ''}`}>
      {card ? (
        <>
          <span className="text-3xl font-bold text-white leading-none">{card.rank}</span>
          {suit
            ? <span className={`text-3xl leading-tight ${suit.cls}`}>{suit.sym}</span>
            : <span className="text-3xl leading-tight text-gray-500">?</span>}
        </>
      ) : (
        <span className="text-gray-700 text-3xl font-bold">?</span>
      )}
    </div>
  )
}

function SuitRow({ targetCard, usedCards, onPick }) {
  return (
    <div className="flex gap-2">
      {SUITS.map(s => {
        const isCurrent = targetCard.suit === s.id
        // A suit is "used" only if rank+suit lives on a different card.
        const usedByOther = !isCurrent && isCardUsed(usedCards, targetCard.rank, s.id, targetCard)
        return (
          <button key={s.id} onClick={() => !usedByOther && onPick(s.id)}
            disabled={usedByOther}
            className={`flex-1 py-3 rounded-xl border text-2xl transition-colors
              ${usedByOther
                ? 'opacity-25 bg-gray-800 border-gray-700 cursor-default'
                : isCurrent
                  ? `bg-gray-700 border-emerald-500 ${s.cls}`
                  : `bg-gray-800 border-gray-600 ${s.cls} active:bg-gray-700`}`}>
            {s.sym}
          </button>
        )
      })}
    </div>
  )
}
