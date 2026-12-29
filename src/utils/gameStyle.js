// How the game is playing, chosen when a session starts (next to the stakes). Not exclusive:
// a game can be "loose + passive" or "loose + splashy". Tight and loose are opposites, so picking
// one clears the other. Stored on the session as gameStyle: ['loose', 'passive'].
export const GAME_STYLES = [
  { id: 'tight',   label: 'Tight' },
  { id: 'passive', label: 'Passive' },
  { id: 'loose',   label: 'Loose' },
  { id: 'splashy', label: 'Splashy' },
]

const OPPOSITE = { tight: 'loose', loose: 'tight' }

export function toggleGameStyle(selected, id) {
  const list = selected || []
  if (list.includes(id)) return list.filter(s => s !== id)
  return [...list.filter(s => s !== OPPOSITE[id]), id]
}

export const gameStyleLabel = (styles) =>
  (styles || []).map(id => GAME_STYLES.find(g => g.id === id)?.label || id).join(' · ')
