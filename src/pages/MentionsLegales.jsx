import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { LEGAL_INFO } from '../lib/legal-info.js'

const NBSP = '\u00a0'

export default function MentionsLegales() {
  const { publisher, hosting, vat, lastUpdate } = LEGAL_INFO

  return (
    <>
      <Helmet>
        <title>Mentions légales — AntiGaspi</title>
        <meta
          name="description"
          content="Mentions légales de l'application AntiGaspi : éditeur, hébergement, contact."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
            Mentions légales
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Dernière mise à jour&nbsp;: {lastUpdate}
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Éditeur de l'application
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            <strong>{publisher.legalName}</strong>
            <br />
            Forme juridique&nbsp;: {publisher.legalForm}
            <br />
            SIRET&nbsp;: {publisher.siret}
            <br />
            Adresse&nbsp;: {publisher.address}
            <br />
            Email&nbsp;:{' '}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>
            <br />
            Site web&nbsp;:{' '}
            <a
              href={publisher.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-500 hover:underline"
            >
              {publisher.website}
            </a>
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Directeur de la publication
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            {publisher.director}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            TVA
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            {vat.intracommunityNumber ? (
              <>
                Numéro de TVA intracommunautaire&nbsp;:{' '}
                <strong>{vat.intracommunityNumber}</strong>
              </>
            ) : (
              vat.notice
            )}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Hébergement
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            <strong>Frontend&nbsp;:</strong> {hosting.frontend.name} —{' '}
            {hosting.frontend.address}
            <br />
            <a
              href={hosting.frontend.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-500 hover:underline text-sm"
            >
              {hosting.frontend.url}
            </a>
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            <strong>Base de données et authentification&nbsp;:</strong>{' '}
            {hosting.backend.name} — {hosting.backend.address}
            <br />
            Région d'hébergement des données&nbsp;: {hosting.backend.region}
            <br />
            <a
              href={hosting.backend.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-500 hover:underline text-sm"
            >
              {hosting.backend.url}
            </a>
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Propriété intellectuelle
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            L'ensemble des contenus présents sur cette application (textes,
            images, logo, marque, code source, design) est la propriété
            exclusive de {publisher.tradeName}, à l'exception des contenus
            tiers identifiés (logos des sous-traitants, images Open Food
            Facts). Toute reproduction, distribution ou exploitation non
            autorisée est interdite.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Données personnelles
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le traitement de vos données personnelles est décrit dans la{' '}
            <Link
              to="/politique-confidentialite"
              className="text-brand-500 hover:underline"
            >
              politique de confidentialité
            </Link>
            . Pour toute question relative à vos données, contactez{' '}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Contact
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Pour toute question, suggestion ou réclamation&nbsp;:{NBSP}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>
          </p>
        </section>

        <p className="text-sm text-gray-500 dark:text-gray-400 pt-4 border-t border-light-border dark:border-dark-border">
          Voir aussi&nbsp;:{' '}
          <Link to="/politique-confidentialite" className="text-brand-500 hover:underline">
            Confidentialité
          </Link>{' '}
          •{' '}
          <Link to="/cgu" className="text-brand-500 hover:underline">
            CGU
          </Link>{' '}
          •{' '}
          <Link to="/cgv" className="text-brand-500 hover:underline">
            CGV
          </Link>
        </p>
      </div>
    </>
  )
}
