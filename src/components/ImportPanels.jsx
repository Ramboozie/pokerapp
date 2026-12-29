import { Undo2 } from 'lucide-react'

const fmtDate = iso => new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const MAX_LISTED = 8

// Shown after choosing a file for "Add from backup", before anything is changed.
export function MergePreview({ plan, onConfirm, onCancel }) {
  const { summary } = plan
  const listed = summary.newSessions.slice(0, MAX_LISTED)
  const more = summary.newSessions.length - listed.length
  return (
    <div className="mb-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/5 px-4 py-3 space-y-2">
      <p className="text-sm font-semibold text-emerald-300">Add from backup</p>
      <p className="text-xs text-gray-300">
        This will add {plural(summary.newSessions.length, 'session')} and {plural(summary.newHands, 'hand')} to what you have now. Nothing you already have is changed or removed.
      </p>

      {listed.length > 0 && (
        <ul className="space-y-1">
          {listed.map(s => (
            <li key={s.id} className="text-xs text-gray-400 flex justify-between gap-2">
              <span>{fmtDate(s.startedAt)} · {s.stakes}{s.venue ? ` · ${s.venue}` : ''}</span>
              <span className="text-gray-500 shrink-0">{plural(s.hands, 'hand')}</span>
            </li>
          ))}
          {more > 0 && <li className="text-xs text-gray-500">and {plural(more, 'more session')}</li>}
        </ul>
      )}

      <ul className="space-y-0.5 text-xs text-gray-500 list-disc pl-4">
        {summary.sessionsAlreadyHere > 0 && <li>{plural(summary.sessionsAlreadyHere, 'session')} in the file you already have (kept as is).</li>}
        {summary.handsInExistingSessions > 0 && <li>{plural(summary.handsInExistingSessions, 'extra hand')} will be added to sessions you already have.</li>}
        {summary.unfinishedClosed > 0 && <li>{plural(summary.unfinishedClosed, 'unfinished session')} will be added as finished.</li>}
        {summary.handsSkipped > 0 && <li className="text-amber-400">{plural(summary.handsSkipped, 'hand')} skipped: their session is not in the file.</li>}
      </ul>

      <p className="text-xs text-gray-500">A safety copy of your current data is saved first, so you can undo.</p>
      <div className="flex gap-2 pt-1">
        <button onClick={onConfirm} className="bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl active:bg-emerald-700">Add them</button>
        <button onClick={onCancel} className="bg-gray-800 border border-gray-700 text-gray-300 text-xs font-medium px-4 py-2 rounded-xl active:bg-gray-700">Cancel</button>
      </div>
    </div>
  )
}

const REASON_TEXT = { restore: 'restore', merge: 'add from backup', undo: 'undo' }

// Offered after a Restore / Add from backup, until dismissed.
export function UndoBar({ snapshot, onUndo, onDismiss }) {
  if (!snapshot) return null
  const when = new Date(snapshot.savedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return (
    <div className="mb-4 rounded-2xl border border-gray-800 bg-gray-900 px-4 py-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-gray-300">Safety copy from before your last {REASON_TEXT[snapshot.reason] || 'change'}</p>
        <p className="text-xs text-gray-500">{when} · {plural(snapshot.sessions, 'session')}, {plural(snapshot.hands, 'hand')}</p>
      </div>
      <button onClick={onUndo} className="shrink-0 flex items-center gap-1 text-xs font-semibold text-amber-300 px-2 py-2 rounded-lg active:bg-amber-500/20">
        <Undo2 size={13} /> Go back to it
      </button>
      <button onClick={onDismiss} className="shrink-0 text-xs font-semibold text-gray-500 px-1 py-2 active:text-gray-300">Dismiss</button>
    </div>
  )
}
