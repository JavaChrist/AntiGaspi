import { Link } from 'react-router-dom'
import { Sparkles, ArrowRight, ShieldCheck, Leaf } from 'lucide-react'
import Button from '../ui/Button.jsx'

/**
 * Section hero de la landing publique : titre fort, accroche,
 * deux CTA (inscription / connexion) et un badge de réassurance RGPD.
 */
export default function LandingHero() {
  return (
    <section className="relative overflow-hidden">
      {/* Halo emerald discret en arrière-plan */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-500/5 via-transparent to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -translate-x-1/2 -z-10 w-[60rem] h-[60rem] rounded-full bg-brand-500/10 blur-3xl opacity-50"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-12 sm:pb-20 text-center">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20 mb-6">
          <Sparkles size={14} />
          Application 100&nbsp;% gratuite pour démarrer
        </span>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-gray-900 dark:text-white leading-tight mb-6">
          Plus jamais une&nbsp;
          <span className="text-brand-500">DLC dépassée</span>
          <br className="hidden sm:block" />
          dans ton frigo.
        </h1>

        <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-10">
          AntiGaspi suit tes produits, t'alerte avant qu'ils périment et te propose une recette IA
          pour les sauver. Économise jusqu'à
          <strong className="text-brand-500"> 30&nbsp;€ par mois </strong>
          en réduisant ton gaspillage alimentaire.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mb-8">
          <Link to="/signup" className="w-full sm:w-auto">
            <Button size="lg" icon={ArrowRight} className="w-full sm:w-auto">
              Créer mon compte gratuit
            </Button>
          </Link>
          <Link to="/login" className="w-full sm:w-auto">
            <Button size="lg" variant="secondary" className="w-full sm:w-auto">
              J'ai déjà un compte
            </Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-500 dark:text-gray-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={16} className="text-brand-500" />
            Données hébergées en Europe
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Leaf size={16} className="text-brand-500" />
            Sans publicité, sans tracking
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={16} className="text-brand-500" />
            Installable sur mobile (PWA)
          </span>
        </div>
      </div>
    </section>
  )
}
