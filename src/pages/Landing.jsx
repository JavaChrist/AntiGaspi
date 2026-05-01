import { Helmet } from 'react-helmet-async'
import LandingHero from '../components/landing/LandingHero.jsx'
import LandingImpact from '../components/landing/LandingImpact.jsx'
import LandingFeatures from '../components/landing/LandingFeatures.jsx'
import LandingHowItWorks from '../components/landing/LandingHowItWorks.jsx'
import LandingPricing from '../components/landing/LandingPricing.jsx'
import LandingFAQ from '../components/landing/LandingFAQ.jsx'
import LandingCTA from '../components/landing/LandingCTA.jsx'

/**
 * Landing page publique d'AntiGaspi.
 *
 * Affichée sur `/` quand l'utilisateur n'est pas connecté
 * (cf. Dashboard.jsx qui dispatch selon `isAuthenticated`).
 *
 * Structure :
 *   - Hero : positionnement écolo + double CTA (signup / login)
 *   - Impact : 4 chiffres choc (ADEME / FAO) — pourquoi ça compte
 *   - Features : 6 cards d'avantages produit
 *   - HowItWorks : 3 étapes du parcours utilisateur
 *   - Pricing : Free vs Premium
 *   - FAQ : 6 questions fréquentes accordion
 *   - CTA final : "Rejoindre le mouvement"
 *
 * Le footer (avec mentions légales + crédits JavaChrist) est géré
 * globalement par `<Layout>` et reste affiché au-dessous.
 */
export default function Landing() {
  const url = 'https://antigaspi.javachrist.fr/'
  const title = 'AntiGaspi — Réduisons notre gaspillage alimentaire, ensemble'
  const description =
    'Application anti-gaspi alimentaire 100% gratuite. Suis tes produits, reçois des alertes avant la DLC, génère des recettes IA et participe à un mouvement collectif pour réduire le gaspillage et le CO\u2082.'
  const ogImage = 'https://antigaspi.javachrist.fr/icones/logo-512.png'

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />

        {/* Open Graph */}
        <meta property="og:type" content="website" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={ogImage} />
        <meta property="og:url" content={url} />
        <meta property="og:site_name" content="AntiGaspi" />
        <meta property="og:locale" content="fr_FR" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={ogImage} />

        {/* Données structurées : SoftwareApplication pour Google */}
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'AntiGaspi',
            applicationCategory: 'LifestyleApplication',
            operatingSystem: 'Web, iOS, Android (PWA)',
            description,
            url,
            offers: [
              {
                '@type': 'Offer',
                name: 'Plan gratuit',
                price: '0',
                priceCurrency: 'EUR',
              },
              {
                '@type': 'Offer',
                name: 'Plan Premium',
                price: '4.99',
                priceCurrency: 'EUR',
              },
            ],
            author: {
              '@type': 'Organization',
              name: 'JavaChrist',
              url: 'https://javachrist.fr',
            },
          })}
        </script>
      </Helmet>

      <LandingHero />
      <LandingImpact />
      <LandingFeatures />
      <LandingHowItWorks />
      <LandingPricing />
      <LandingFAQ />
      <LandingCTA />
    </>
  )
}
