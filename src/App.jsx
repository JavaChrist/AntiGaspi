import { Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import { ThemeProvider } from './contexts/ThemeContext.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import Layout from './components/layout/Layout.jsx'
import OfflineBanner from './components/OfflineBanner.jsx'
import CookieBanner from './components/CookieBanner.jsx'
import PwaUpdatePrompt from './components/PwaUpdatePrompt.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import OnboardingTour from './components/onboarding/OnboardingTour.jsx'
import { usePendingReferral } from './hooks/usePendingReferral.js'

import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import AddProduct from './pages/AddProduct.jsx'
import Recipes from './pages/Recipes.jsx'
import MealPlan from './pages/MealPlan.jsx'
import ShoppingList from './pages/ShoppingList.jsx'
import Stats from './pages/Stats.jsx'
import Household from './pages/Household.jsx'
import InviteAccept from './pages/InviteAccept.jsx'
import Premium from './pages/Premium.jsx'
import PremiumSuccess from './pages/PremiumSuccess.jsx'
import About from './pages/About.jsx'
import Settings from './pages/Settings.jsx'
import MentionsLegales from './pages/MentionsLegales.jsx'
import PolitiqueConfidentialite from './pages/PolitiqueConfidentialite.jsx'
import CGU from './pages/CGU.jsx'
import CGV from './pages/CGV.jsx'
import NotFound from './pages/NotFound.jsx'
import Referral from './pages/Referral.jsx'

/**
 * Petit composant interne dont le seul rôle est d'exécuter les hooks
 * transverses qui dépendent de useAuth() (donc qui doivent vivre
 * SOUS le AuthProvider). Ne rend rien.
 */
function RootEffects() {
  usePendingReferral()
  return null
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <AuthProvider>
          <RootEffects />
          <OfflineBanner />
          <OnboardingTour />
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/add" element={<AddProduct />} />
              <Route path="/recipes" element={<Recipes />} />
              <Route path="/menus" element={<MealPlan />} />
              <Route path="/shopping" element={<ShoppingList />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/household" element={<Household />} />
              <Route path="/invite/:token" element={<InviteAccept />} />
              <Route path="/premium" element={<Premium />} />
              <Route path="/premium/success" element={<PremiumSuccess />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/about" element={<About />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/parrainage" element={<Referral />} />
              <Route path="/mentions-legales" element={<MentionsLegales />} />
              <Route path="/politique-confidentialite" element={<PolitiqueConfidentialite />} />
              <Route path="/cgu" element={<CGU />} />
              <Route path="/cgv" element={<CGV />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          <CookieBanner />
          <PwaUpdatePrompt />
          <Toaster
            position="top-right"
            theme="system"
            richColors
            closeButton
            toastOptions={{
              className: 'rounded-xl',
            }}
          />
        </AuthProvider>
      </ErrorBoundary>
    </ThemeProvider>
  )
}
