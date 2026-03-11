import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { TELL_CATEGORIES, TELL_CATEGORY_COLOR } from '../constants/gameConstants.js'
import { TELL_PRESETS } from '../constants/tellPresets.js'

const SEATS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const OUTCOMES = [
  { id: 'pending',    label: 'Pending',    cls: 'bg-gray-700 text-gray-300 border-gray-600'          },
  { id: 'accurate',  label: 'Accurate',   cls: 'bg-emerald-700 text-emerald-200 border-emerald-600'  },
  { id: 'inaccurate',label: 'Inaccurate', cls: 'bg-red-800 text-red-200 border-red-700'              },
]

export default function TellLogger({ navigate, params = {} }) {
  const { logTell, activeSession, getSessionHands } = usePoker()

  const [seatMode, setSeatMode]           = useState('seat')
  const [playerSeat, setPlayerSeat]       = useState('')
  const [playerName, setPlayerName]       = useState('')
  const [category, setCategory]           = useState('')
  const [selectedPreset, setSelectedPreset] = useState('')
  const [description, setDescription]     = useState('')
  const [confidence, setConfidence]       = useState(3)
  const [outcome, setOutcome]             = useState('pending')
  const [linkedHandId, setLinkedHandId]   = useState('')
  const [notes, setNotes]                 = useState('')

  if (!activeSession) {
    navigate('dashboard')
    return null
  }

  const sessionHands = getSessionHands(activeSession.id)
  const presets = category ? (TELL_PRESETS[category] || []) : []
  const playerLabel = seatMode === 'seat'
    ? (playerSeat ? `Seat ${playerSeat}` : '')
    : playerName

  const canSave = playerLabel && category && description.trim()

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset)
    setDescription(preset)
  }

  const handleCategoryChange = (cat) => {
    setCategory(cat)
    setSelectedPreset('')
    setDescription('')
  }

  const handleSave = (andNext = false) => {
    logTell({
      playerLabel,
      tellCategory: category,
      tellDescription: description,
      confidence,
      outcome,
      linkedHandId: linkedHandId || null,
      notes,
    })
    if (andNext) {
      setPlayerSeat(''); setPlayerName(''); setCategory(''); setSelectedPreset('')
      setDescription(''); setConfidence(3); setOutcome('pending')
      setLinkedHandId(''); setNotes('')
    } else {
      navigate('dashboard')
    }
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('dashboard')}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-800 text-gray-400 active:bg-gray-700"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="text-xl font-bold text-white">Log Tell</h1>
      </div>

      <div className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Player</label>
          <div className="flex gap-2 mb-2">
            <button
              onClick={() => setSeatMode('seat')}
              className={`flex-1 py-2 rounded-xl border text-sm font-medium transition-colors
                ${seatMode === 'seat' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-gray-800 border-gray-700 text-gray-400'}`}
            >
              Seat #
            </button>
            <button
              onClick={() => setSeatMode('name')}
              className={`flex-1 py-2 rounded-xl border text-sm font-medium transition-colors
                ${seatMode === 'name' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-gray-800 border-gray-700 text-gray-400'}`}
            >
              Custom
            </button>
          </div>
          {seatMode === 'seat' ? (
            <div className="flex flex-wrap gap-2">
              {SEATS.map(s => (
                <button
                  key={s}
                  onClick={() => setPlayerSeat(s)}
                  className={`w-10 h-10 rounded-xl border text-sm font-semibold transition-colors
                    ${playerSeat === s
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                    }`}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <input
              type="text"
              value={playerName}
              onChange={e => setPlayerName(e.target.value)}
              placeholder="e.g. Big guy in red, Reg with headphones"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600"
            />
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Tell Category</label>
          <div className="flex flex-wrap gap-2">
            {TELL_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3 py-2 rounded-xl border text-sm font-medium transition-colors
                  ${category === cat.id
                    ? `${cat.color} border-current`
                    : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                  }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {presets.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Quick Presets</label>
            <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto">
              {presets.map(p => (
                <button
                  key={p}
                  onClick={() => handlePresetSelect(p)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors
                    ${selectedPreset === p
                      ? `${TELL_CATEGORY_COLOR[category]} border-current`
                      : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                    }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Description</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Describe the tell in your own words..."
            rows={2}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">
            Confidence <span className="text-gray-600 font-normal">(how sure are you?)</span>
          </label>
          <div className="flex gap-3">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                onClick={() => setConfidence(n)}
                className={`text-2xl transition-transform active:scale-110 ${n <= confidence ? 'text-yellow-400' : 'text-gray-700'}`}
              >
                ★
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Outcome</label>
          <div className="flex gap-2">
            {OUTCOMES.map(o => (
              <button
                key={o.id}
                onClick={() => setOutcome(o.id)}
                className={`flex-1 py-2.5 rounded-xl border text-sm font-semibold transition-colors
                  ${outcome === o.id ? o.cls : 'bg-gray-800 border-gray-700 text-gray-500'}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {sessionHands.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Link to Hand <span className="text-gray-600 font-normal">(optional)</span>
            </label>
            <select
              value={linkedHandId}
              onChange={e => setLinkedHandId(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-600 appearance-none"
            >
              <option value="">— No linked hand —</option>
              {[...sessionHands].reverse().map(h => (
                <option key={h.id} value={h.id}>
                  {h.position} · {h.result} {h.amount ? `$${h.amount}` : ''} · {new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Notes (optional)</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Context, hand strength villain likely had, follow-up observations..."
            rows={2}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600 resize-none"
          />
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        <button
          onClick={() => handleSave(true)}
          disabled={!canSave}
          className="flex-1 bg-gray-800 disabled:opacity-40 border border-gray-700 text-white font-semibold py-3.5 rounded-2xl"
        >
          Save + Next
        </button>
        <button
          onClick={() => handleSave(false)}
          disabled={!canSave}
          className="flex-1 bg-blue-600 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-3.5 rounded-2xl"
        >
          Save
        </button>
      </div>
    </div>
  )
}
