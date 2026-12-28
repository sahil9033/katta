import '@fontsource/anek-latin/400.css'
import '@fontsource/anek-latin/500.css'
import '@fontsource/anek-latin/600.css'
import '@fontsource/anek-latin/700.css'
import '@fontsource/anek-devanagari/400.css'
import '@fontsource/anek-devanagari/600.css'
import './lib/installPrompt'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { App } from './App'
import { initTheme } from './lib/theme'
import './styles/global.css'
import './styles/responsive.css'
import './styles/refine.css'

declare global {
  interface Window { kattaWebUpdateAvailable?: boolean }
}

initTheme()

// Recheck deployments when an installed app returns to the foreground.
if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  let controlled = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) {
      window.kattaWebUpdateAvailable = true
      window.dispatchEvent(new Event('katta:web-update'))
    }
    controlled = true
  })
  const checkUpdate = () => {
    if (document.visibilityState === 'visible') {
      void navigator.serviceWorker.getRegistration().then(registration => registration?.update()).catch(() => {
        // Offline users keep the installed shell until connectivity returns.
      })
    }
  }
  document.addEventListener('visibilitychange', checkUpdate)
  window.addEventListener('online', checkUpdate)
  checkUpdate()
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
