import { Home, CreditCard, Eye, Clock } from 'lucide-react'
import { usePoker } from '../store/PokerContext.jsx'

const TABS = [
  { id: 'dashboard', label: 'Home',    Icon: Home       },
  { id: 'hand',      label: 'Hand',    Icon: CreditCard },
  { id: 'tell',      label: 'Tell',    Icon: Eye        },
  { id: 'history',   label: 'History', Icon: Clock      },
]

export default function BottomNav({ page, navigate }) {
  const { activeSession } = usePoker()

  const handleTab = (id) => {
    if ((id === 'hand' || id === 'tell') && !activeSession) {
      navigate('dashboard')
      return
    }
    navigate(id)
  }

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-gray-900 border-t border-gray-800 flex z-50"
         style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {TABS.map(({ id, label, Icon }) => {
        const isActive = page === id
        const isDisabled = (id === 'hand' || id === 'tell') && !activeSession
        return (
          <button
            key={id}
            onClick={() => handleTab(id)}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 transition-colors
              ${isActive
                ? 'text-emerald-400'
                : isDisabled
                  ? 'text-gray-700'
                  : 'text-gray-500 active:text-gray-300'
              }`}
          >
            <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} />
            <span className="text-[10px] font-medium tracking-wide">{label}</span>
            {isActive && (
              <span className="absolute bottom-0 w-8 h-0.5 bg-emerald-400 rounded-t-full" />
            )}
          </button>
        )
      })}
    </nav>
  )
}
