import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { runBootCleanup } from './lib/boot-cleanup.js'
import { initSentry } from './lib/sentry.js'
import './index.css'

// Sentry doit être initialisé avant toute autre chose pour pouvoir
// capter les erreurs dès le boot (no-op en dev ou sans DSN configuré).
initSentry()

// Cleanup défensif en background : désinscrit les SW orphelins
// d'anciennes versions et purge les caches obsolètes.
runBootCleanup()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <App />
        </BrowserRouter>
      </HelmetProvider>
    </ErrorBoundary>
  </StrictMode>
)
