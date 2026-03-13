export const GAME_TYPES = ['NLH']

export const STAKES_PRESETS = ['.25/.50', '1/2', '2/5', '2/5/10']

export const POSITIONS = ['SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN']

export const POSITION_COLORS = {
  BTN:     'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  CO:      'bg-blue-500/20 text-blue-400 border-blue-500/40',
  HJ:      'bg-sky-500/20 text-sky-400 border-sky-500/40',
  MP:      'bg-purple-500/20 text-purple-400 border-purple-500/40',
  'UTG+1': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40',
  UTG:     'bg-yellow-500/20 text-yellow-400 border-yellow-500/40',
  BB:      'bg-orange-500/20 text-orange-400 border-orange-500/40',
  SB:      'bg-orange-500/20 text-orange-400 border-orange-500/40',
}

export const RESULT_STYLES = {
  won:    { label: 'Won',    bg: 'bg-emerald-600', text: 'text-emerald-400' },
  lost:   { label: 'Lost',   bg: 'bg-red-600',     text: 'text-red-400'     },
  chopped:{ label: 'Chop',   bg: 'bg-amber-600',   text: 'text-amber-400'   },
  folded:          { label: 'Folded',       bg: 'bg-gray-600',    text: 'text-gray-400'    },
  'bluff-success': { label: 'Bluff ✓',     bg: 'bg-purple-600',  text: 'text-purple-400'  },
  'bluff-fail':    { label: 'Bluff ✗',     bg: 'bg-rose-700',    text: 'text-rose-400'    },
}

export const TELL_CATEGORIES = [
  { id: 'physical', label: 'Physical',  color: 'bg-purple-500/20 text-purple-400 border-purple-500/40' },
  { id: 'betting',  label: 'Betting',   color: 'bg-blue-500/20 text-blue-400 border-blue-500/40'       },
  { id: 'timing',   label: 'Timing',    color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'       },
  { id: 'verbal',   label: 'Verbal',    color: 'bg-orange-500/20 text-orange-400 border-orange-500/40' },
  { id: 'sizing',   label: 'Sizing',    color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40' },
  { id: 'other',    label: 'Other',     color: 'bg-gray-500/20 text-gray-400 border-gray-500/40'       },
]

export const TELL_CATEGORY_COLOR = Object.fromEntries(
  TELL_CATEGORIES.map(c => [c.id, c.color])
)

export const OUTCOME_STYLES = {
  pending:   { label: 'Pending',    badge: 'bg-gray-700 text-gray-300'     },
  accurate:  { label: 'Accurate',   badge: 'bg-emerald-700 text-emerald-200' },
  inaccurate:{ label: 'Inaccurate', badge: 'bg-red-800 text-red-200'       },
}
