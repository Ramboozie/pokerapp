import { useState } from 'react'
import { X } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { GAME_TYPES, STAKES_PRESETS } from '../constants/gameConstants.js'

export default function SessionSetup({ navigate }) {
  const { startSession } = usePoker()
  const [gameType, setGameType] = useState('NLH')
  const [stakes, setStakes] = useState('')
  const [customStakes, setCustomStakes] = useState('')
  const [venue, setVenue] = useState('')
  const [notes, setNotes] = useState('')

  const isCustom = stakes === 'custom'
  const finalStakes = isCustom ? customStakes : stakes

  const handleStart = () => {
    if (!finalStakes) return
    startSession({ gameType, stakes: finalStakes, venue, notes })
    navigate('dashboard')
  }

  return (
    <div className="px-4 pt-6 pb-8 min-h-dvh">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-xl font-bold text-white">New Session</h1>
        <button
          onClick={() => navigate('dashboard')}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 text-gray-400 active:bg-gray-700"
        >
          <X size={18} />
        </button>
      </div>

      <div className="space-y-6">
        <Field label="Game Type">
          <div className="flex flex-wrap gap-2">
            {GAME_TYPES.map(g => (
              <Chip key={g} label={g} selected={gameType === g} onSelect={() => setGameType(g)} />
            ))}
          </div>
        </Field>

        <Field label="Stakes">
          <div className="flex flex-wrap gap-2">
            {STAKES_PRESETS.map(s => (
              <Chip key={s} label={s} selected={stakes === s} onSelect={() => setStakes(s)} />
            ))}
            <Chip label="Custom" selected={isCustom} onSelect={() => setStakes('custom')} />
          </div>
          {isCustom && (
            <input
              type="text"
              value={customStakes}
              onChange={e => setCustomStakes(e.target.value)}
              placeholder="e.g. 3/6, 50/100"
              className="mt-2 w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-emerald-600"
            />
          )}
        </Field>

        <Field label="Venue (optional)">
          <input
            type="text"
            value={venue}
            onChange={e => setVenue(e.target.value)}
            placeholder="e.g. Bellagio, Home game"
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-emerald-600"
          />
        </Field>

        <Field label="Session Notes (optional)">
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Table lineup, game feel, goals..."
            rows={3}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-emerald-600 resize-none"
          />
        </Field>
      </div>

      <button
        onClick={handleStart}
        disabled={!finalStakes}
        className="mt-8 w-full bg-emerald-600 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold text-lg py-4 rounded-2xl transition-colors"
      >
        Start Session
      </button>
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

function Chip({ label, selected, onSelect }) {
  return (
    <button
      onClick={onSelect}
      className={`px-4 py-2 rounded-xl border text-sm font-medium transition-colors
        ${selected
          ? 'bg-emerald-600 border-emerald-500 text-white'
          : 'bg-gray-800 border-gray-700 text-gray-300 active:bg-gray-700'
        }`}
    >
      {label}
    </button>
  )
}
