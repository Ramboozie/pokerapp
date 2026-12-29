import { useEffect, useState } from 'react'
import { ShieldCheck, ShieldAlert, Download } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'
import { backupStatus, getLastBackup, runBackup } from '../utils/backup.js'
import { getStorageInfo, formatBytes } from '../utils/storageHealth.js'
import { STORAGE_KEY } from '../utils/backup.js'

const RESULT_TEXT = {
  shared: 'Backup shared.',
  downloaded: 'Backup saved to your downloads.',
  cancelled: 'Backup cancelled.',
}

export function useBackup() {
  const { sessions, hands, tells, activeSessionId } = usePoker()
  const [last, setLast] = useState(getLastBackup)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const status = backupStatus({ lastBackup: last, handsNow: hands.length })

  const run = async () => {
    setBusy(true)
    try {
      // Back up what is on screen, which stays correct even if the latest browser save failed.
      const result = await runBackup(JSON.stringify({ sessions, hands, tells, activeSessionId }))
      setMessage(RESULT_TEXT[result])
      setLast(getLastBackup())
    } catch {
      setMessage('Backup failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return { status, run, busy, message }
}

const dataBytes = () => { try { return (localStorage.getItem(STORAGE_KEY) || '').length } catch { return 0 } }

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function statusLine({ level, days, newHands }) {
  if (level === 'empty') return 'Nothing to back up yet.'
  if (level === 'never') return `Never backed up. ${plural(newHands, 'hand')} exist only on this phone.`
  const when = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
  return `Last backup ${when}${newHands > 0 ? `, ${plural(newHands, 'new hand')} since` : ''}.`
}

// Amber nudge on the home screen when a backup is overdue (or one was just made).
export function BackupReminder({ backup }) {
  const needs = backup.status.level === 'never' || backup.status.level === 'due'
  if (!needs && !backup.message) return null
  return (
    <div className={`mb-4 rounded-2xl border px-4 py-3 flex items-center gap-3 ${needs ? 'bg-amber-500/10 border-amber-500/40' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
      {needs ? <ShieldAlert size={18} className="text-amber-400 shrink-0" /> : <ShieldCheck size={18} className="text-emerald-400 shrink-0" />}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${needs ? 'text-amber-300' : 'text-emerald-300'}`}>{needs ? 'Back up your data' : backup.message}</p>
        {needs && <p className="text-xs text-gray-400 mt-0.5">{statusLine(backup.status)}</p>}
      </div>
      {needs && (
        <button onClick={backup.run} disabled={backup.busy}
          className="shrink-0 bg-amber-500 text-gray-900 text-xs font-bold px-3 py-2 rounded-xl active:bg-amber-400 disabled:opacity-50">
          {backup.busy ? 'Saving...' : 'Back up now'}
        </button>
      )}
    </div>
  )
}

// Always-visible status on the History page.
export function DataSafetyCard({ backup }) {
  const [info, setInfo] = useState(null)
  useEffect(() => { getStorageInfo().then(setInfo) }, [backup.message])
  const warn = backup.status.level === 'never' || backup.status.level === 'due'

  return (
    <div className="mb-4 rounded-2xl border border-gray-800 bg-gray-900 px-4 py-3 space-y-1.5">
      <div className="flex items-center gap-2">
        {warn ? <ShieldAlert size={15} className="text-amber-400" /> : <ShieldCheck size={15} className="text-emerald-400" />}
        <p className={`text-xs font-semibold ${warn ? 'text-amber-300' : 'text-gray-300'}`}>{statusLine(backup.status)}</p>
      </div>
      {info && (
        <p className="text-xs text-gray-500">
          {`Your data: ${formatBytes(dataBytes())} (the browser allows roughly 5 MB). `}
          {info.persisted
            ? 'Protected: the browser will not clear this data on its own.'
            : 'Not protected: if the phone runs low on space or you clear site data, the browser may delete it. Keep backups.'}
        </p>
      )}
      {backup.message && <p className="text-xs text-emerald-400">{backup.message}</p>}
      <button onClick={backup.run} disabled={backup.busy || backup.status.level === 'empty'}
        className="mt-1 flex items-center gap-1.5 bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 text-xs font-medium px-3 py-2 rounded-xl active:bg-emerald-600/30 disabled:opacity-40">
        <Download size={13} />
        {backup.busy ? 'Saving...' : 'Back up now'}
      </button>
    </div>
  )
}
