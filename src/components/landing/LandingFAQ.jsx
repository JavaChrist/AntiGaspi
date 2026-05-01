import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils.js'

const FAQS = [
  {
    q: 'AntiGaspi est-il vraiment gratuit ?',
    a: 'Oui. Le plan gratuit te permet de suivre 30 produits, de générer 5 recettes IA par mois, de scanner 1 ticket de caisse par mois et d\u2019utiliser toutes les fonctions essentielles. Le Premium à 4,99 €/mois débloque l\u2019illimité et le mode famille — il n\u2019est pas obligatoire pour utiliser l\u2019app au quotidien.',
  },
  {
    q: 'Que devient ma vie privée ?',
    a: 'Tes données sont stockées en Europe (hébergeur Supabase) et ne sont jamais revendues. AntiGaspi n\u2019affiche aucune publicité et n\u2019utilise pas de tracker invasif. Tu peux exporter ou supprimer toutes tes données en un clic depuis les paramètres.',
  },
  {
    q: 'Comment fonctionne le scan code-barres ?',
    a: 'Tu autorises l\u2019accès à la caméra de ton smartphone, vises le code-barres du produit et AntiGaspi récupère automatiquement le nom, la marque et la photo via l\u2019API publique OpenFoodFacts. Tu n\u2019as plus qu\u2019à renseigner la DLC.',
  },
  {
    q: 'L\u2019IA des recettes, c\u2019est quoi exactement ?',
    a: 'AntiGaspi utilise Mistral AI, un modèle d\u2019IA générative français. Tu coches les ingrédients que tu veux utiliser, et il te propose une recette adaptée (vegan, rapide, etc.). Aucune donnée personnelle n\u2019est envoyée à l\u2019IA, uniquement la liste de produits.',
  },
  {
    q: 'Puis-je l\u2019installer sur mon téléphone ?',
    a: 'Oui ! AntiGaspi est une PWA (Progressive Web App). Depuis Safari ou Chrome mobile, tu peux l\u2019ajouter à ton écran d\u2019accueil et l\u2019utiliser comme une vraie application native, avec un mode hors-ligne intégré.',
  },
  {
    q: 'Le mode famille permet quoi ?',
    a: 'Avec un compte Premium, tu invites jusqu\u2019à 6 membres de ton foyer (par email). Tout le monde voit le même frigo, la même liste de courses et les recettes générées, en temps réel.',
  },
]

export default function LandingFAQ() {
  const [openIdx, setOpenIdx] = useState(0)

  return (
    <section
      aria-labelledby="faq-heading"
      className="py-16 sm:py-24 bg-light-card/50 dark:bg-dark-card/30"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h2
            id="faq-heading"
            className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4"
          >
            Questions <span className="text-brand-500">fréquentes</span>
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Une question qui n&apos;est pas listée ?{' '}
            <a href="mailto:contact@javachrist.fr" className="text-brand-500 hover:underline">
              Écris-moi directement
            </a>
            .
          </p>
        </div>

        <ul className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx
            return (
              <li
                key={item.q}
                className="rounded-2xl border border-light-border dark:border-dark-border bg-light-base dark:bg-dark-card overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-light-hover dark:hover:bg-dark-hover transition"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${idx}`}
                >
                  <span className="font-semibold text-gray-900 dark:text-white">{item.q}</span>
                  <ChevronDown
                    size={20}
                    className={cn(
                      'text-brand-500 shrink-0 transition-transform',
                      isOpen && 'rotate-180'
                    )}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div
                    id={`faq-${idx}`}
                    className="px-5 pb-5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed"
                  >
                    {item.a}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
