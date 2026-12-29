import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { useBackup } from './DataSafety.jsx'

// Shown above every screen when the browser could not save, or when stored data could not be read.
export default function StorageWarnings() {
  const { saveError, loadProblem } = usePoker()
  const backup = useBackup()
  const [dismissedLoad, setDismissedLoad] = useState(false)

  if (saveError) {
    return (
      <div className="m-3 rounded-2xl border border-red-500/50 bg-red-500/10 px-4 py-3">
        <div className="flex items-start gap-2">
          <AlertTriangle size={16} className="text-red-400 mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-red-300">Your latest changes are not being saved</p>
            <p className="text-xs text-gray-400 mt-0.5">Browser storage is full or blocked (private mode?). Back up now so nothing is lost.</p>
            {backup.message && <p className="text-xs text-emerald-400 mt-1">{backup.message}</p>}
          </div>
          <button onClick={backup.run} disabled={backup.busy}
            className="shrink-0 bg-red-500 text-white text-xs font-bold px-3 py-2 rounded-xl active:bg-red-400 disabled:opacity-50">
            {backup.busy ? 'Saving...' : 'Back up'}
          </button>
        </div>
      </div>
    )
  }

  if (loadProblem && !dismissedLoad) {
    return (
      <div className="m-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 flex items-start gap-2">
        <AlertTriangle size={16} className="text-amber-400 mt-0.5 shrink-0" />
        <p className="flex-1 text-xs text-gray-300">Your saved data could not be read, so the app started empty. A copy of the unreadable data was kept on this device. If you have a backup file, use History, then Restore.</p>
        <button onClick={() => setDismissedLoad(true)} className="text-xs font-semibold text-gray-400 px-1">OK</button>
      </div>
    )
  }
  return null
}
