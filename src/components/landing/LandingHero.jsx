import { Link } from 'react-router-dom'
import { Globe, ArrowRight, ShieldCheck, Leaf, Sparkles } from 'lucide-react'
import Button from '../ui/Button.jsx'

/**
 * Section hero de la landing publique.
 *
 * Positionnement choisi : impact collectif et écologique.
 * Mieux gérer ses courses = un petit geste quotidien pour la planète.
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
          <Globe size={14} />
          Ensemble pour la planète, un geste à la fois
        </span>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-gray-900 dark:text-white leading-tight mb-6">
          Et si on <span className="text-brand-500">réduisait notre gaspillage</span>{' '}
          ensemble&nbsp;?
        </h1>

        <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-10">
          Chaque kilo d&apos;aliment jeté, c&apos;est aussi de l&apos;eau, de l&apos;énergie et du
          CO<sub>2</sub> gaspillés. AntiGaspi t&apos;aide à mieux gérer tes courses — un petit geste
          quotidien qui, multiplié par{' '}
          <strong className="text-brand-500">des milliers de foyers</strong>, change vraiment les
          choses.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mb-8">
          <Link to="/signup" className="w-full sm:w-auto">
            <Button size="lg" icon={ArrowRight} className="w-full sm:w-auto">
              Rejoindre le mouvement
            </Button>
          </Link>
          <Link to="/login" className="w-full sm:w-auto">
            <Button size="lg" variant="secondary" className="w-full sm:w-auto">
              J&apos;ai déjà un compte
            </Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-500 dark:text-gray-400">
          <span className="inline-flex items-center gap-1.5">
            <Leaf size={16} className="text-brand-500" />
            100&nbsp;% gratuit pour démarrer
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={16} className="text-brand-500" />
            Données hébergées en Europe
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={16} className="text-brand-500" />
            Sans publicité, sans tracking
          </span>
        </div>
      </div>
    </section>
  )
}
