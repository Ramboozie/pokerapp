// Connects the app's screens to the browser's history, so the phone's back button / swipe-back steps back
// through screens instead of leaving the app.
//  - Switching between the three main tabs (Home / Log Hand / History) replaces the current entry.
//  - Going into a deeper screen (session setup, end session, session detail) pushes a new entry.
//  - Going to a main tab always replaces, so the stack never fills with stale "end session" style screens.
export const TOP_LEVEL = ['dashboard', 'hand', 'history']

export const DEFAULT_ROUTE = { page: 'dashboard', params: {} }

const sameRoute = (a, b) => a.page === b.page && JSON.stringify(a.params || {}) === JSON.stringify(b.params || {})

export function historyAction(current, target) {
  if (sameRoute(current, target)) return 'none'
  return TOP_LEVEL.includes(target.page) ? 'replace' : 'push'
}

// Route stored in history.state, or the default if the entry has none (e.g. first load).
export const routeFromState = (state) =>
  state && state.route && typeof state.route.page === 'string' ? { page: state.route.page, params: state.route.params || {} } : DEFAULT_ROUTE
