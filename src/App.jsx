import { useState, useRef, useEffect } from 'react'
import { PokerProvider } from './store/PokerContext.jsx'
import BottomNav from './components/BottomNav.jsx'
import Dashboard from './pages/Dashboard.jsx'
import SessionSetup from './pages/SessionSetup.jsx'
import HandLogger from './pages/HandLogger.jsx'
import History from './pages/History.jsx'
import EndSession from './pages/EndSession.jsx'
import SessionDetail from './pages/SessionDetail.jsx'
import PhonePreviewPicker from './components/PhonePreviewPicker.jsx'
import StorageWarnings from './components/StorageWarnings.jsx'
import { historyAction, routeFromState } from './utils/navHistory.js'

export default function App() {
  const [route, setRoute] = useState(() => routeFromState(window.history.state))
  const routeRef = useRef(route)
  const { page, params: pageParams } = route

  useEffect(() => {
    window.history.replaceState({ route: routeRef.current }, '')
    const onPop = (e) => { const r = routeFromState(e.state); routeRef.current = r; setRoute(r) }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = (p, params = {}) => {
    const target = { page: p, params }
    const action = historyAction(routeRef.current, target)
    if (action === 'none') return
    routeRef.current = target
    window.history[action === 'push' ? 'pushState' : 'replaceState']({ route: target }, '')
    setRoute(target)
  }

  const showNav = !['session-setup', 'end-session'].includes(page)

  const renderPage = () => {
    switch (page) {
      case 'dashboard':     return <Dashboard navigate={navigate} />
      case 'session-setup': return <SessionSetup navigate={navigate} />
      case 'hand':          return <HandLogger navigate={navigate} />
      case 'history':       return <History navigate={navigate} />
      case 'end-session':   return <EndSession navigate={navigate} />
      case 'session-detail':return <SessionDetail navigate={navigate} params={pageParams} />
      default:              return <Dashboard navigate={navigate} />
    }
  }

  return (
    <PokerProvider>
      <div className="min-h-dvh bg-gray-950">
        <StorageWarnings />
        <div className={showNav ? 'pb-20' : ''}>
          {renderPage()}
        </div>
        {showNav && <BottomNav page={page} navigate={navigate} />}
        <PhonePreviewPicker />
      </div>
    </PokerProvider>
  )
}
