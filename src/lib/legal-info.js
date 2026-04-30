/**
 * Informations légales centralisées pour AntiGaspi.
 *
 * À COMPLÉTER avant la mise en production : voir tous les champs
 * marqués `À COMPLÉTER` ci-dessous. Une fois remplis, les pages
 * Mentions légales / Politique de confidentialité / CGU / CGV
 * récupèrent automatiquement les bonnes valeurs.
 *
 * Source de vérité unique : si tu changes d'adresse, de SIRET ou
 * de médiateur, tu ne modifies qu'ici.
 */

export const LEGAL_INFO = {
  // -------- Identité de l'éditeur --------
  publisher: {
    legalName: 'GROHENS Christian — JavaChrist',
    tradeName: 'JavaChrist',
    appName: 'AntiGaspi',
    legalForm: 'Entreprise Individuelle (EI)',
    siret: '[33859331200030]',
    rcs: null,
    capital: null,
    director: 'Christian GROHENS',
    address: '[5 rue Maurice Fonvieille 31120 Portet-sur-Garonne]',
    contactEmail: 'support@javachrist.fr',
    website: 'https://javachrist.fr',
    appUrl: 'https://anti-gaspi.vercel.app',
  },

  // -------- TVA --------
  vat: {
    // Mettre `null` si TVA non applicable (franchise en base, art. 293B CGI)
    // sinon mettre le numéro de TVA intracommunautaire
    intracommunityNumber: null,
    notice: 'TVA non applicable — article 293 B du CGI (franchise en base)',
  },

  // -------- Hébergement --------
  hosting: {
    frontend: {
      name: 'Vercel Inc.',
      address: '340 S Lemon Ave #4133, Walnut, CA 91789, États-Unis',
      url: 'https://vercel.com',
    },
    backend: {
      name: 'Supabase Inc.',
      address: '970 Toa Payoh North #07-04, Singapore 318992',
      region: 'Frankfurt (Allemagne, UE)',
      url: 'https://supabase.com',
    },
  },

  // -------- Sous-traitants RGPD --------
  // Liste affichée dans la politique de confidentialité.
  // Ajouter / retirer selon les services réellement utilisés.
  processors: [
    {
      name: 'Vercel Inc.',
      role: 'Hébergement de l\u2019application web',
      country: 'États-Unis (Data Privacy Framework)',
      privacyUrl: 'https://vercel.com/legal/privacy-policy',
    },
    {
      name: 'Supabase Inc.',
      role: 'Base de données, authentification, stockage',
      country: 'Allemagne (UE — Frankfurt)',
      privacyUrl: 'https://supabase.com/privacy',
    },
    {
      name: 'Mistral AI',
      role: 'Génération de recettes à partir des ingrédients fournis',
      country: 'France (UE — Paris)',
      privacyUrl: 'https://mistral.ai/terms#privacy-policy',
    },
    {
      name: 'Mollie B.V.',
      role: 'Traitement sécurisé des paiements (abonnement Premium)',
      country: 'Pays-Bas (UE — Amsterdam)',
      privacyUrl: 'https://www.mollie.com/privacy',
    },
    {
      name: 'Resend Inc.',
      role: 'Envoi d\u2019emails transactionnels (invitations, alertes DLC)',
      country: 'États-Unis (Data Privacy Framework)',
      privacyUrl: 'https://resend.com/legal/privacy-policy',
    },
    {
      name: 'Plausible Insights OÜ',
      role: 'Statistiques anonymes d\u2019utilisation (sans cookie)',
      country: 'Estonie (UE)',
      privacyUrl: 'https://plausible.io/privacy',
    },
    {
      name: 'Open Food Facts',
      role: 'Récupération d\u2019informations publiques sur les produits scannés',
      country: 'France (UE)',
      privacyUrl: 'https://world.openfoodfacts.org/privacy',
    },
  ],

  // -------- Premium / Mollie --------
  premium: {
    priceMonthlyEur: 2.99,
    paymentProvider: 'Mollie B.V. (Pays-Bas)',
    billingCurrency: 'EUR',
    billingFrequency: 'mensuelle, sans engagement',
  },

  // -------- Médiation de la consommation (obligatoire B2C en France) --------
  // À COMPLÉTER : tu dois souscrire à un médiateur de la consommation pour
  // pouvoir vendre légalement à des particuliers. Choix populaires :
  //   - FEVAD (e-commerce)            → https://www.mediateurfevad.fr/
  //   - CMAP                          → https://www.cmap.fr/
  //   - Médiateur du e-commerce       → https://www.mediateurfnac.fr/
  // Une fois inscrit, remplis ces champs.
  mediator: {
    name: '[Médiation Consommation Développement]',
    address: '[3 rue J. Constant Milleret 42000 Saint-Etienne]',
    website: '[https://www.medconsodev.eu]',
  },

  // -------- Dates --------
  // Mets à jour à chaque modification substantielle des CGU/CGV/Politique.
  lastUpdate: '30 avril 2026',
}

export default LEGAL_INFO
