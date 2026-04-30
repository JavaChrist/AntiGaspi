import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Refrigerator,
  Camera,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Crown,
  Users,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Check,
} from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import Button from '../ui/Button.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useUserSettings } from '../../hooks/useUserSettings.js'
import { cn } from '../../lib/utils.js'

/**
 * Événement custom pour relancer le tour depuis n'importe où (notamment
 * depuis Settings → bouton « Relancer la visite guidée »).
 *
 * Usage côté émetteur :
 *   window.dispatchEvent(new CustomEvent('antigaspi:restart-tour'))
 */
const RESTART_EVENT = 'antigaspi:restart-tour'

/**
 * Routes sur lesquelles on n'affiche JAMAIS le tour, même au premier
 * login. Évite de masquer un flux critique (auth, paiement, invitation).
 */
const HIDDEN_ROUTES = [
  '/login',
  '/signup',
  '/invite',
  '/premium/success',
]

const STEPS = [
  {
    icon: Sparkles,
    iconBg: 'bg-brand-100 dark:bg-brand-900/30',
    iconColor: 'text-brand-500',
    title: 'Bienvenue sur AntiGaspi\u00a0!',
    body: (
      <>
        <p>
          AntiGaspi t&apos;aide à <strong>gérer ton frigo</strong> et à{' '}
          <strong>réduire le gaspillage alimentaire</strong>. En quelques
          étapes, on te montre l&apos;essentiel.
        </p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
          Ce petit tour ne dure qu&apos;une minute.
        </p>
      </>
    ),
  },
  {
    icon: Camera,
    iconBg: 'bg-blue-500/10',
    iconColor: 'text-blue-500',
    title: '1. Ajoute tes produits',
    body: (
      <>
        <p>
          Depuis le bouton{' '}
          <strong className="inline-flex items-center gap-1">
            <Refrigerator size={16} aria-hidden="true" /> Ajouter un produit
          </strong>
          , tu peux scanner le code-barres avec ta caméra (les infos sont
          récupérées automatiquement) ou tout saisir à la main.
        </p>
        <p className="mt-3">
          N&apos;oublie pas de renseigner la <strong>date de péremption</strong>{' '}
          pour que le système puisse t&apos;alerter en temps voulu.
        </p>
      </>
    ),
  },
  {
    icon: Clock,
    iconBg: 'bg-dlc-warning/10 dark:bg-dlc-warning/20',
    iconColor: 'text-dlc-warning',
    title: '2. Suis tes DLC en couleur',
    body: (
      <>
        <p>Sur ton tableau de bord, chaque produit a un badge coloré&nbsp;:</p>
        <ul className="space-y-2 mt-3">
          <li className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-dlc-urgent shrink-0" />
            <span className="flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-dlc-urgent" aria-hidden="true" />
              <strong>Urgent</strong> — à consommer aujourd&apos;hui ou demain
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-dlc-warning shrink-0" />
            <span className="flex items-center gap-1.5">
              <Clock size={14} className="text-dlc-warning" aria-hidden="true" />
              <strong>Bientôt</strong> — dans 2 ou 3 jours
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-dlc-ok shrink-0" />
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-dlc-ok" aria-hidden="true" />
              <strong>OK</strong> — pas d&apos;urgence
            </span>
          </li>
        </ul>
      </>
    ),
  },
  {
    icon: ChefHat,
    iconBg: 'bg-purple-500/10',
    iconColor: 'text-purple-500',
    title: '3. Génère des recettes anti-gaspi',
    body: (
      <>
        <p>
          Sur la page <strong>Recettes</strong>, sélectionne les ingrédients
          qui périment bientôt et notre IA te propose une recette adaptée
          (régime végétarien possible).
        </p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
          Plan gratuit&nbsp;: 5 recettes par mois. Premium&nbsp;: illimité.
        </p>
      </>
    ),
  },
  {
    icon: Users,
    iconBg: 'bg-brand-100 dark:bg-brand-900/30',
    iconColor: 'text-brand-500',
    title: '4. Partage avec ta famille (Premium)',
    body: (
      <>
        <p>
          Avec <strong className="inline-flex items-center gap-1">
            <Crown size={16} aria-hidden="true" className="text-brand-500" />
            Premium
          </strong>{' '}
          (2,99{'\u00a0'}€/mois), invite ta famille à partager le frigo, la
          liste de courses et les notifications DLC.
        </p>
        <p className="mt-3">
          Tu profites aussi de produits illimités, recettes IA illimitées et
          statistiques avancées.
        </p>
      </>
    ),
  },
]

function StepDots({ current, total, onJump }) {
  return (
    <div className="flex justify-center gap-2 mb-4" role="tablist">
      {Array.from({ length: total }).map((_, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => onJump(idx)}
          aria-label={`Aller à l'étape ${idx + 1}`}
          aria-current={idx === current ? 'step' : undefined}
          className={cn(
            'h-2 rounded-full transition-all',
            idx === current
              ? 'w-8 bg-brand-500'
              : 'w-2 bg-gray-300 dark:bg-gray-600 hover:bg-gray-400',
          )}
        />
      ))}
    </div>
  )
}

export default function OnboardingTour() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { settings, loading: settingsLoading, updateSettings } = useUserSettings()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [forceShow, setForceShow] = useState(false)

  // Écoute l'événement de relance (depuis Settings)
  useEffect(() => {
    const handler = () => {
      setForceShow(true)
      setStep(0)
      setOpen(true)
    }
    window.addEventListener(RESTART_EVENT, handler)
    return () => window.removeEventListener(RESTART_EVENT, handler)
  }, [])

  // Affichage automatique au premier login
  useEffect(() => {
    if (authLoading || settingsLoading) return
    if (!isAuthenticated) {
      setOpen(false)
      return
    }
    // Routes sur lesquelles on n'affiche pas le tour
    if (HIDDEN_ROUTES.some((r) => location.pathname.startsWith(r))) {
      setOpen(false)
      return
    }
    if (forceShow) return
    if (settings && settings.onboarding_completed === false) {
      setOpen(true)
      setStep(0)
    }
  }, [
    authLoading,
    settingsLoading,
    isAuthenticated,
    settings,
    location.pathname,
    forceShow,
  ])

  const totalSteps = STEPS.length
  const isLast = step === totalSteps - 1
  const isFirst = step === 0

  const markCompleted = async () => {
    try {
      await updateSettings({ onboarding_completed: true })
    } catch {
      // Pas grave si la sauvegarde échoue : on n'embête pas l'utilisateur,
      // le tour se relancera au prochain refresh mais c'est un cas marginal.
    }
  }

  const handleClose = async () => {
    setOpen(false)
    setForceShow(false)
    if (settings?.onboarding_completed === false) {
      await markCompleted()
    }
  }

  const handleFinish = async () => {
    setOpen(false)
    setForceShow(false)
    await markCompleted()
  }

  if (!open) return null

  const Step = STEPS[step]
  const Icon = Step.icon

  return (
    <Modal
      isOpen={open}
      onClose={handleClose}
      size="md"
      title={null}
      closable
    >
      <div className="text-center px-2 pt-2">
        <div
          className={cn(
            'mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-4',
            Step.iconBg,
          )}
        >
          <Icon size={32} className={Step.iconColor} aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
          {Step.title}
        </h2>
        <div className="text-gray-600 dark:text-gray-300 leading-relaxed text-left space-y-2">
          {Step.body}
        </div>
      </div>

      <div className="mt-8">
        <StepDots current={step} total={totalSteps} onJump={setStep} />

        <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 mt-4">
          {!isFirst ? (
            <Button
              variant="ghost"
              icon={ArrowLeft}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Précédent
            </Button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="text-sm text-gray-500 dark:text-gray-400 hover:text-brand-500 transition px-4 py-2"
            >
              Passer le tour
            </button>
          )}

          {isLast ? (
            <Button icon={Check} onClick={handleFinish}>
              C&apos;est parti&nbsp;!
            </Button>
          ) : (
            <Button
              icon={ArrowRight}
              onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
            >
              Suivant
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

/**
 * Helper exporté pour relancer le tour depuis n'importe où.
 * À utiliser dans Settings : `restartOnboarding()`
 */
export function restartOnboarding() {
  window.dispatchEvent(new CustomEvent(RESTART_EVENT))
}
