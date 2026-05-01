import { Link } from 'react-router-dom'
import { ArrowRight, Refrigerator } from 'lucide-react'

/**
 * Section CTA finale : grosse incitation à créer un compte.
 * Affichée juste avant le footer pour clore le parcours de la landing.
 */
export default function LandingCTA() {
  return (
    <section className="py-16 sm:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-gradient-to-br from-brand-500 to-emerald-600 text-white p-8 sm:p-12 text-center overflow-hidden shadow-2xl">
          {/* Décor : icône Refrigerator filigrane */}
          <Refrigerator
            size={200}
            aria-hidden="true"
            className="absolute -right-8 -bottom-8 text-white/10"
          />

          <h2 className="relative text-3xl sm:text-4xl font-extrabold mb-4">
            Prêt à dire&nbsp;
            <span className="underline decoration-white/40">adieu au gaspillage</span>&nbsp;?
          </h2>
          <p className="relative text-lg text-white/90 max-w-xl mx-auto mb-8">
            Inscription en 30&nbsp;secondes, aucune carte bancaire requise. Le plan gratuit reste
            gratuit.
          </p>

          <Link
            to="/signup"
            className="relative inline-flex items-center justify-center gap-2 bg-white text-brand-600 hover:bg-white/90 font-semibold px-8 py-4 text-lg rounded-xl shadow-md transition-all"
          >
            Créer mon compte gratuit
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
