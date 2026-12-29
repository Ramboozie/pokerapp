// Saves a text file the way each device handles it best:
//  - phones (touch screens that support file sharing): the system share sheet, which can save to
//    Files / Drive, email, AirDrop, etc. This is the reliable path for installed web apps.
//  - everything else (desktop, or browsers without file sharing): a normal download.
// Returns 'shared' | 'downloaded' | 'cancelled'. `env` is injectable so this can be tested without a browser.

export function pickExportMethod({ canShareFiles, coarsePointer }) {
  return canShareFiles && coarsePointer ? 'share' : 'download'
}

export function browserEnv() {
  return {
    navigator, document, URL, Blob, File,
    matchMedia: window.matchMedia ? q => window.matchMedia(q) : () => ({ matches: false }),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  }
}

export async function saveTextFile(filename, mimeType, text, env = browserEnv()) {
  const blob = new env.Blob([text], { type: mimeType })
  const file = new env.File([blob], filename, { type: mimeType })

  const canShareFiles = typeof env.navigator.canShare === 'function' && typeof env.navigator.share === 'function'
    && env.navigator.canShare({ files: [file] })
  const coarsePointer = !!env.matchMedia('(pointer: coarse)').matches

  if (pickExportMethod({ canShareFiles, coarsePointer }) === 'share') {
    try {
      await env.navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled'   // user closed the share sheet
      // any other failure: fall through to a normal download
    }
  }

  const url = env.URL.createObjectURL(blob)
  const a = env.document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  env.document.body.appendChild(a)   // some browsers ignore clicks on detached links
  a.click()
  // Do not release the link immediately: Safari and some Android browsers cancel the download if you do.
  env.setTimeout(() => { a.remove(); env.URL.revokeObjectURL(url) }, 4000)
  return 'downloaded'
}
