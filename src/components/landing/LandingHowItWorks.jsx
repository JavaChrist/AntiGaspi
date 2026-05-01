import { ScanBarcode, Bell, ChefHat } from 'lucide-react'

const STEPS = [
  {
    icon: ScanBarcode,
    title: 'Tu ajoutes tes courses',
    description:
      'Scan code-barres, ajout manuel ou import OpenFoodFacts. Une à deux minutes après tes courses, ton frigo est à jour.',
  },
  {
    icon: Bell,
    title: 'On te prévient avant la DLC',
    description:
      'Alertes par email et notifications push. Plus aucune mauvaise surprise au fond du tiroir.',
  },
  {
    icon: ChefHat,
    title: 'On te propose une recette',
    description:
      'Coche les produits qui doivent être consommés, l\u2019IA Mistral te génère une recette avec ce que tu as déjà.',
  },
]

export default function LandingHowItWorks() {
  return (
    <section
      aria-labelledby="how-heading"
      className="py-16 sm:py-24 bg-light-card/50 dark:bg-dark-card/30"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2
            id="how-heading"
            className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4"
          >
            Comment&nbsp;<span className="text-brand-500">ça marche</span>
            &nbsp;?
          </h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Trois étapes, pas plus. Mis en place en 5&nbsp;minutes le premier jour, puis quelques
            secondes après chaque sortie de courses.
          </p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {/* Trait reliant les étapes en desktop */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-12 left-1/4 right-1/4 h-0.5 bg-gradient-to-r from-brand-500/30 via-brand-500/30 to-brand-500/30"
          />

          {STEPS.map((step, idx) => (
            <li
              key={step.title}
              className="relative bg-light-base dark:bg-dark-card rounded-2xl p-6 border border-light-border dark:border-dark-border text-center"
            >
              <div className="relative inline-flex flex-col items-center mb-4">
                <div className="w-24 h-24 rounded-full bg-brand-500/10 text-brand-500 flex items-center justify-center mb-3">
                  <step.icon size={40} aria-hidden="true" />
                </div>
                <span
                  className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-brand-500 text-white font-bold flex items-center justify-center text-sm shadow-lg"
                  aria-label={`Étape ${idx + 1}`}
                >
                  {idx + 1}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
