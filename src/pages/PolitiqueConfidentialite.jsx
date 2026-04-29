import { Helmet } from 'react-helmet-async'

export default function PolitiqueConfidentialite() {
  return (
    <>
      <Helmet>
        <title>Politique de confidentialité — JavaChrist</title>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
          Politique de confidentialité
        </h1>

        <p className="text-sm text-gray-500">Dernière mise à jour : à compléter</p>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Données collectées
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Nous collectons uniquement les données strictement nécessaires au fonctionnement du
            service : adresse email, mot de passe (haché), données métier que vous renseignez
            volontairement.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Utilisation des données
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Vos données servent uniquement à vous fournir le service. Aucune donnée n'est revendue,
            partagée à des fins publicitaires, ou utilisée pour du profilage commercial.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Sous-traitants
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Nos sous-traitants techniques (RGPD-compliant) sont :
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
            <li>Vercel — hébergement frontend</li>
            <li>Supabase — base de données et authentification</li>
            <li>Resend — envoi d'emails transactionnels</li>
            <li>Mollie — traitement des paiements (si applicable)</li>
            <li>Plausible — statistiques anonymes (sans cookie)</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Vos droits</h2>
          <p className="text-gray-700 dark:text-gray-300">
            Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, d'effacement,
            de portabilité et d'opposition concernant vos données. Vous pouvez exercer ces droits
            depuis vos paramètres ou par email à{' '}
            <a href="mailto:contact@javachrist.fr" className="link">
              contact@javachrist.fr
            </a>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Durée de conservation
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Vos données sont conservées tant que votre compte est actif. Lors de la suppression de
            votre compte, l'ensemble de vos données est effacé sous 30 jours maximum.
          </p>
        </section>
      </div>
    </>
  )
}
