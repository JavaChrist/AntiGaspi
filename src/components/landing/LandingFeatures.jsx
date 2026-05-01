import { Refrigerator, ChefHat, Users, ShoppingCart, WifiOff, BarChart3 } from 'lucide-react'

const FEATURES = [
  {
    icon: Refrigerator,
    title: 'Suivi DLC intelligent',
    description:
      'Ajoute tes produits en scannant le code-barres. AntiGaspi te prévient quand une DLC arrive à échéance, classée par couleur.',
  },
  {
    icon: ChefHat,
    title: 'Recettes IA Mistral',
    description:
      'Plus d\u2019idée pour ce qui doit être consommé ? Génère une recette personnalisée en 5 secondes, vegan ou non, à partir de ton frigo.',
  },
  {
    icon: Users,
    title: 'Mode famille',
    description:
      'Partage ton frigo avec ton conjoint et tes enfants. Ajout, recettes et liste de courses synchronisés en temps réel.',
  },
  {
    icon: ShoppingCart,
    title: 'Liste de courses partagée',
    description:
      'Une liste unique pour tout le foyer. Ajoute en un clic les ingrédients manquants d\u2019une recette IA générée.',
  },
  {
    icon: WifiOff,
    title: 'Fonctionne hors-ligne',
    description:
      'Application progressive (PWA) installable comme une vraie app : ouverture instantanée même sans réseau.',
  },
  {
    icon: BarChart3,
    title: 'Stats anti-gaspi',
    description:
      'Visualise tes kg sauvés, tes économies et ton taux d\u2019efficacité mois après mois. De quoi rester motivé.',
  },
]

export default function LandingFeatures() {
  return (
    <section
      aria-labelledby="features-heading"
      className="py-16 sm:py-24 bg-light-card/50 dark:bg-dark-card/30"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2
            id="features-heading"
            className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4"
          >
            Tout ce qu&apos;il faut pour&nbsp;
            <span className="text-brand-500">arrêter de jeter</span>
          </h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Conçu pour le quotidien d&apos;un foyer francophone. Pas de superflu, juste les
            fonctions qui sauvent vraiment des aliments.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {FEATURES.map((feat) => (
            <article
              key={feat.title}
              className="rounded-2xl p-6 bg-light-base dark:bg-dark-card border border-light-border dark:border-dark-border shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              <div className="w-12 h-12 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center mb-4">
                <feat.icon size={24} aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {feat.title}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {feat.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
