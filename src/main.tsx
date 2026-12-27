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

initTheme()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
