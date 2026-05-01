import { Link } from 'react-router-dom'
import { Check, Crown, Leaf } from 'lucide-react'
import Button from '../ui/Button.jsx'

const FREE_PERKS = [
  'Jusqu\u2019à 30 produits suivis',
  '5 recettes IA Mistral / mois',
  '1 scan de ticket de caisse / mois',
  'Liste de courses solo',
  'Notifications email avant la DLC',
  'Statistiques anti-gaspi',
  'Mode hors-ligne',
]

const PREMIUM_PERKS = [
  'Produits illimités',
  'Recettes IA illimitées',
  'Scan ticket de caisse illimité',
  'Mode famille (jusqu\u2019à 6 membres)',
  'Liste de courses partagée',
  'Support prioritaire',
  'Soutiens un projet indépendant',
]

export default function LandingPricing() {
  return (
    <section aria-labelledby="pricing-heading" className="py-16 sm:py-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2
            id="pricing-heading"
            className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4"
          >
            Un <span className="text-brand-500">prix juste</span>, sans engagement
          </h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Le plan gratuit est largement suffisant pour une personne seule. Le Premium est là pour
            les familles et celles et ceux qui veulent soutenir le projet.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Plan Free */}
          <article className="rounded-2xl p-6 sm:p-8 bg-light-base dark:bg-dark-card border border-light-border dark:border-dark-border shadow-sm flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <Leaf className="text-brand-500" size={22} />
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Gratuit</h3>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Pour découvrir et l&apos;usage individuel
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold text-gray-900 dark:text-white">
                0&nbsp;€
              </span>
              <span className="text-gray-500 dark:text-gray-400"> / mois</span>
            </div>

            <ul className="space-y-2 mb-8 flex-1">
              {FREE_PERKS.map((perk) => (
                <li
                  key={perk}
                  className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <Check size={18} className="text-brand-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <Link to="/signup" className="block">
              <Button variant="secondary" className="w-full">
                Démarrer gratuitement
              </Button>
            </Link>
          </article>

          {/* Plan Premium */}
          <article className="relative rounded-2xl p-6 sm:p-8 bg-gradient-to-br from-brand-500 to-emerald-600 text-white shadow-xl flex flex-col">
            <span className="absolute -top-3 right-6 px-3 py-1 rounded-full text-xs font-semibold bg-white text-brand-600 shadow-md">
              Recommandé pour les familles
            </span>

            <div className="flex items-center gap-2 mb-2">
              <Crown size={22} />
              <h3 className="text-xl font-bold">Premium</h3>
            </div>
            <p className="text-sm text-white/80 mb-4">
              Pour les foyers et ceux qui veulent tout débloquer
            </p>
            <div className="mb-6">
              <span className="text-4xl font-extrabold">4,99&nbsp;€</span>
              <span className="text-white/80"> / mois</span>
            </div>

            <ul className="space-y-2 mb-8 flex-1">
              {PREMIUM_PERKS.map((perk) => (
                <li key={perk} className="flex items-start gap-2 text-sm">
                  <Check size={18} className="text-white shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <Link to="/signup" className="block">
              <button
                type="button"
                className="w-full bg-white text-brand-600 hover:bg-white/90 font-semibold py-3 px-6 rounded-xl transition-all"
              >
                Essayer le Premium
              </button>
            </Link>

            <p className="text-xs text-white/70 mt-3 text-center">
              Sans engagement, résiliable en un clic.
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}
