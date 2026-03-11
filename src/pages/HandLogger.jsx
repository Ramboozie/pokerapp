import { useState } from 'react'
import { ChevronLeft, Plus, Minus } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { POSITIONS, POSITION_COLORS, RESULT_STYLES } from '../constants/gameConstants.js'

const RESULTS = ['won', 'lost', 'chopped', 'folded']

export default function HandLogger({ navigate }) {
  const { logHand, activeSession } = usePoker()

  const [position, setPosition]       = useState('')
  const [heroStack, setHeroStack]     = useState('')
  const [effStack, setEffStack]       = useState('')
  const [numPlayers, setNumPlayers]   = useState(2)
  const [potSize, setPotSize]         = useState('')
  const [action, setAction]           = useState('')
  const [result, setResult]           = useState('')
  const [amount, setAmount]           = useState('')
  const [notes, setNotes]             = useState('')

  if (!activeSession) {
    navigate('dashboard')
    return null
  }

  const canSave = position && result

  const handleSave = () => {
    logHand({ position, heroStack: Number(heroStack) || 0, effStack: Number(effStack) || 0, numPlayers, potSize: Number(potSize) || 0, action, result, amount: Number(amount) || 0, notes })
    navigate('dashboard')
  }

  const handleSaveAnother = () => {
    logHand({ position, heroStack: Number(heroStack) || 0, effStack: Number(effStack) || 0, numPlayers, potSize: Number(potSize) || 0, action, result, amount: Number(amount) || 0, notes })
    setPosition(''); setResult(''); setAmount(''); setAction(''); setNotes(''); setPotSize('')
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
        <h1 className="text-xl font-bold text-white">Log Hand</h1>
      </div>

      <div className="space-y-5">
        <Field label="Your Position">
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map(p => (
              <button
                key={p}
                onClick={() => setPosition(p)}
                className={`px-3 py-2 rounded-xl border text-sm font-semibold transition-colors
                  ${position === p
                    ? `${POSITION_COLORS[p]} border-current`
                    : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                  }`}
              >
                {p}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Hero Stack ($)">
            <NumberInput value={heroStack} onChange={setHeroStack} placeholder="e.g. 500" />
          </Field>
          <Field label="Eff. Stack ($)">
            <NumberInput value={effStack} onChange={setEffStack} placeholder="e.g. 300" />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Players in Hand">
            <div className="flex items-center gap-3 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5">
              <button
                onClick={() => setNumPlayers(p => Math.max(2, p - 1))}
                className="text-gray-400 active:text-white"
              >
                <Minus size={16} />
              </button>
              <span className="flex-1 text-center text-white font-semibold">{numPlayers}</span>
              <button
                onClick={() => setNumPlayers(p => Math.min(9, p + 1))}
                className="text-gray-400 active:text-white"
              >
                <Plus size={16} />
              </button>
            </div>
          </Field>
          <Field label="Pot Size ($)">
            <NumberInput value={potSize} onChange={setPotSize} placeholder="e.g. 120" />
          </Field>
        </div>

        <Field label="Action Summary (optional)">
          <textarea
            value={action}
            onChange={e => setAction(e.target.value)}
            placeholder="Key action: e.g. UTG raises, BTN calls. Flop A72r: cbet 1/2, call. Turn K: check-raise jam..."
            rows={3}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600 resize-none"
          />
        </Field>

        <Field label="Result">
          <div className="grid grid-cols-2 gap-2">
            {RESULTS.map(r => {
              const s = RESULT_STYLES[r]
              return (
                <button
                  key={r}
                  onClick={() => setResult(r)}
                  className={`py-3 rounded-xl font-semibold text-sm border transition-colors
                    ${result === r
                      ? `${s.bg} text-white border-transparent`
                      : 'bg-gray-800 border-gray-700 text-gray-400 active:bg-gray-700'
                    }`}
                >
                  {s.label}
                </button>
              )
            })}
          </div>
        </Field>

        {(result === 'won' || result === 'lost') && (
          <Field label={`Amount ${result === 'won' ? 'Won' : 'Lost'} ($)`}>
            <NumberInput value={amount} onChange={setAmount} placeholder="0" />
          </Field>
        )}

        <Field label="Notes (optional)">
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Reads, decision rationale, mistakes..."
            rows={2}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-emerald-600 resize-none"
          />
        </Field>
      </div>

      <div className="mt-6 flex gap-3">
        <button
          onClick={handleSaveAnother}
          disabled={!canSave}
          className="flex-1 bg-gray-800 disabled:opacity-40 border border-gray-700 text-white font-semibold py-3.5 rounded-2xl"
        >
          Save + Next
        </button>
        <button
          onClick={handleSave}
          disabled={!canSave}
          className="flex-1 bg-emerald-600 disabled:bg-gray-700 disabled:text-gray-500 text-white font-semibold py-3.5 rounded-2xl"
        >
          Save
        </button>
      </div>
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
    <input
      type="number"
      inputMode="numeric"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-emerald-600"
    />
  )
}
