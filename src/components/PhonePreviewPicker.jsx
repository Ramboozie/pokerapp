import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import { PREVIEW_WIDTHS, loadPreviewWidth, savePreviewWidth } from '../utils/previewWidth.js'

// PC-only helper: pick the column width to see how the app looks at real phone widths.
// Hidden below the md breakpoint, so it never appears on an actual phone.
export default function PhonePreviewPicker() {
  const [width, setWidth] = useState(loadPreviewWidth)
  const pick = (px) => { setWidth(px); savePreviewWidth(px) }

  return (
    <div className="hidden md:flex fixed top-3 right-3 z-[60] items-center gap-1 bg-gray-900/95 border border-gray-800 rounded-xl p-1 shadow-lg">
      <Smartphone size={14} className="text-gray-500 mx-1.5" />
      {PREVIEW_WIDTHS.map(({ px, name, hint }) => (
        <button
          key={px}
          onClick={() => pick(px)}
          title={`${name} — ${px}px. ${hint}`}
          className={`flex flex-col items-center leading-tight px-2.5 py-1 rounded-lg transition-colors
            ${width === px ? 'bg-emerald-600 text-white' : 'text-gray-400 hover:bg-gray-800'}`}
        >
          <span className="text-[11px] font-semibold whitespace-nowrap">{name}</span>
          <span className={`text-[10px] ${width === px ? 'text-emerald-100' : 'text-gray-500'}`}>{px}px</span>
        </button>
      ))}
    </div>
  )
}
