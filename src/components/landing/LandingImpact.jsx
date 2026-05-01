import { Trash2, Cloud, Euro, Globe } from 'lucide-react'

/**
 * Section "Pourquoi c'est important".
 *
 * Quatre chiffres chocs pour donner du sens à l'app : on ne lutte
 * pas seulement contre une DLC qui passe, on agit pour la planète.
 *
 * Sources :
 *   - ADEME : 30 kg de gaspillage alimentaire / personne / an en France,
 *     dont environ 7 kg encore emballés (~159 €/an).
 *   - FAO / GIEC : le gaspillage alimentaire représente 8 à 10 % des
 *     émissions mondiales de gaz à effet de serre.
 *   - ADEME : 1 kg de nourriture jetée ≈ 2,5 kg de CO₂eq.
 */
const STATS = [
  {
    icon: Trash2,
    value: '30 kg',
    label: 'jetés par personne et par an en France',
    source: 'Source : ADEME',
  },
  {
    icon: Cloud,
    value: '8 %',
    label: 'des émissions mondiales de CO₂ viennent du gaspillage alimentaire',
    source: 'Source : FAO / GIEC',
  },
  {
    icon: Euro,
    value: '160 €',
    label: 'gaspillés en moyenne par personne et par an',
    source: 'Source : ADEME',
  },
  {
    icon: Globe,
    value: '1/3',
    label: 'de la nourriture mondiale est gaspillée chaque année',
    source: 'Source : FAO',
  },
]

export default function LandingImpact() {
  return (
    <section
      aria-labelledby="impact-heading"
      className="py-16 sm:py-24 bg-light-card/50 dark:bg-dark-card/30"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2
            id="impact-heading"
            className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4"
          >
            Le gaspillage alimentaire, <span className="text-brand-500">c&apos;est plus grave</span>{' '}
            qu&apos;on ne le pense
          </h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Derrière chaque aliment qu&apos;on jette, il y a aussi de l&apos;eau, des transports, du
            carburant, du temps de production. La bonne nouvelle&nbsp;: chaque foyer peut diviser ce
            chiffre par deux avec quelques bonnes habitudes.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {STATS.map((stat) => (
            <article
              key={stat.label}
              className="rounded-2xl p-5 sm:p-6 bg-light-base dark:bg-dark-card border border-light-border dark:border-dark-border text-center"
            >
              <div className="w-12 h-12 mx-auto rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center mb-4">
                <stat.icon size={24} aria-hidden="true" />
              </div>
              <p className="text-3xl sm:text-4xl font-extrabold text-brand-500 mb-2">
                {stat.value}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-snug mb-3">
                {stat.label}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500">{stat.source}</p>
            </article>
          ))}
        </div>

        <p className="text-center text-base sm:text-lg text-gray-700 dark:text-gray-300 mt-12 max-w-2xl mx-auto">
          Si chaque foyer français réduisait son gaspillage alimentaire de moitié, cela
          représenterait l&apos;équivalent du{' '}
          <strong className="text-brand-500">
            CO<sub>2</sub> émis par 2 millions de voitures en un an
          </strong>
          . Ce sont les petits gestes du quotidien qui, additionnés, font la différence.
        </p>
      </div>
    </section>
  )
}
