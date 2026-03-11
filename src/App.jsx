import { useState } from 'react'
import { PokerProvider } from './store/PokerContext.jsx'
import BottomNav from './components/BottomNav.jsx'
import Dashboard from './pages/Dashboard.jsx'
import SessionSetup from './pages/SessionSetup.jsx'
import HandLogger from './pages/HandLogger.jsx'
import TellLogger from './pages/TellLogger.jsx'
import History from './pages/History.jsx'
import SessionDetail from './pages/SessionDetail.jsx'

export default function App() {
  const [page, setPage] = useState('dashboard')
  const [pageParams, setPageParams] = useState({})

  const navigate = (p, params = {}) => {
    setPage(p)
    setPageParams(params)
  }

  const showNav = !['session-setup'].includes(page)

  const renderPage = () => {
    switch (page) {
      case 'dashboard':     return <Dashboard navigate={navigate} />
      case 'session-setup': return <SessionSetup navigate={navigate} />
      case 'hand':          return <HandLogger navigate={navigate} />
      case 'tell':          return <TellLogger navigate={navigate} params={pageParams} />
      case 'history':       return <History navigate={navigate} />
      case 'session-detail':return <SessionDetail navigate={navigate} params={pageParams} />
      default:              return <Dashboard navigate={navigate} />
    }
  }

  return (
    <PokerProvider>
      <div className="min-h-dvh bg-gray-950">
        <div className={showNav ? 'pb-20' : ''}>
          {renderPage()}
        </div>
        {showNav && <BottomNav page={page} navigate={navigate} />}
      </div>
    </PokerProvider>
  )
}
