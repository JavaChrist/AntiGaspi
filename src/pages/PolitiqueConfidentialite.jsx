import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { LEGAL_INFO } from '../lib/legal-info.js'

const NBSP = '\u00a0'

export default function PolitiqueConfidentialite() {
  const { publisher, processors, lastUpdate } = LEGAL_INFO

  return (
    <>
      <Helmet>
        <title>Politique de confidentialité — AntiGaspi</title>
        <meta
          name="description"
          content="Politique de confidentialité d'AntiGaspi : données collectées, finalités, durées de conservation, droits utilisateur."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
            Politique de confidentialité
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Dernière mise à jour&nbsp;: {lastUpdate}
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            La présente politique décrit comment {publisher.tradeName} traite
            vos données personnelles dans le cadre de l'utilisation de
            l'application {publisher.appName}. Elle est conforme au Règlement
            Général sur la Protection des Données (RGPD) et à la loi
            «{NBSP}Informatique et Libertés{NBSP}».
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            1. Responsable du traitement
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            <strong>{publisher.legalName}</strong>
            <br />
            {publisher.address}
            <br />
            Email&nbsp;:{' '}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            2. Données collectées et finalités
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Nous collectons uniquement les données strictement nécessaires au
            fonctionnement du service, selon les finalités suivantes&nbsp;:
          </p>

          <div className="overflow-x-auto rounded-xl bg-light-card dark:bg-dark-card shadow-md">
            <table className="w-full text-sm">
              <thead className="bg-light-input dark:bg-dark-input text-left">
                <tr>
                  <th className="p-3 font-semibold text-gray-900 dark:text-white">
                    Donnée
                  </th>
                  <th className="p-3 font-semibold text-gray-900 dark:text-white">
                    Finalité
                  </th>
                  <th className="p-3 font-semibold text-gray-900 dark:text-white">
                    Base légale
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border text-gray-700 dark:text-gray-300">
                <tr>
                  <td className="p-3">Email + mot de passe haché</td>
                  <td className="p-3">Création et accès au compte</td>
                  <td className="p-3">Exécution du contrat</td>
                </tr>
                <tr>
                  <td className="p-3">Produits du frigo, DLC, photos</td>
                  <td className="p-3">Service principal de gestion du frigo</td>
                  <td className="p-3">Exécution du contrat</td>
                </tr>
                <tr>
                  <td className="p-3">Recettes générées et favorites</td>
                  <td className="p-3">Historique personnel</td>
                  <td className="p-3">Exécution du contrat</td>
                </tr>
                <tr>
                  <td className="p-3">Membres invités, foyer</td>
                  <td className="p-3">Mode famille (Premium)</td>
                  <td className="p-3">Exécution du contrat</td>
                </tr>
                <tr>
                  <td className="p-3">Identifiants Mollie, statut paiement</td>
                  <td className="p-3">Gestion de l'abonnement Premium</td>
                  <td className="p-3">Exécution du contrat</td>
                </tr>
                <tr>
                  <td className="p-3">Préférences notifications</td>
                  <td className="p-3">Envoi d'alertes DLC par email</td>
                  <td className="p-3">Consentement (opt-in)</td>
                </tr>
                <tr>
                  <td className="p-3">Statistiques anonymes (Plausible)</td>
                  <td className="p-3">Mesure d'audience anonyme</td>
                  <td className="p-3">Intérêt légitime (sans cookie)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            3. Génération de recettes par intelligence artificielle
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Lorsque vous demandez la génération d'une recette, la liste des
            ingrédients sélectionnés est transmise à notre prestataire{' '}
            <strong>Mistral AI</strong> (société française basée à Paris) afin
            de générer la recette. Cette transmission ne contient&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>Aucun identifiant utilisateur</li>
            <li>Aucune adresse email</li>
            <li>Uniquement les noms d'ingrédients et préférences (régime, portions)</li>
          </ul>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Mistral AI s'engage à ne pas réutiliser ces données pour
            l'entraînement de ses modèles dans le cadre de son offre API. Voir{' '}
            <a
              href="https://mistral.ai/terms#privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-500 hover:underline"
            >
              la politique de confidentialité Mistral
            </a>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            4. Sous-traitants
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Pour faire fonctionner l'application, nous faisons appel aux
            sous-traitants suivants. Tous sont engagés contractuellement à
            respecter le RGPD&nbsp;:
          </p>
          <ul className="space-y-3">
            {processors.map((p) => (
              <li
                key={p.name}
                className="rounded-xl bg-light-card dark:bg-dark-card shadow-md p-4"
              >
                <p className="font-semibold text-gray-900 dark:text-white">
                  {p.name}
                </p>
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  {p.role}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Localisation&nbsp;: {p.country}
                  {p.privacyUrl && (
                    <>
                      {' • '}
                      <a
                        href={p.privacyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-500 hover:underline"
                      >
                        Politique de confidentialité
                      </a>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            5. Durées de conservation
          </h2>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>
              <strong>Compte actif&nbsp;:</strong> tant que vous utilisez le
              service.
            </li>
            <li>
              <strong>Suppression du compte&nbsp;:</strong> effacement
              immédiat et définitif de toutes vos données depuis la page «{NBSP}
              Paramètres&nbsp;{NBSP}» (suppression en cascade).
            </li>
            <li>
              <strong>Compte inactif&nbsp;:</strong> au bout de 36 mois sans
              connexion, un email de relance est envoyé. Sans réponse sous 30
              jours, le compte est anonymisé.
            </li>
            <li>
              <strong>Données de paiement Mollie&nbsp;:</strong> conservées 10
              ans conformément aux obligations comptables (Code de commerce).
            </li>
            <li>
              <strong>Logs techniques&nbsp;:</strong> 6 mois maximum.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            6. Vos droits
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Conformément au RGPD, vous disposez des droits suivants&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>
              <strong>Droit d'accès&nbsp;:</strong> consulter toutes vos
              données depuis la page Paramètres ou demander une copie par
              email.
            </li>
            <li>
              <strong>Droit à la portabilité&nbsp;:</strong> bouton «{NBSP}
              Exporter mes données&nbsp;{NBSP}» dans Paramètres → fichier JSON
              téléchargeable.
            </li>
            <li>
              <strong>Droit de rectification&nbsp;:</strong> modifier vos
              informations à tout moment.
            </li>
            <li>
              <strong>Droit à l'effacement&nbsp;:</strong> bouton «{NBSP}
              Supprimer mon compte&nbsp;{NBSP}» dans Paramètres → suppression
              immédiate.
            </li>
            <li>
              <strong>Droit d'opposition&nbsp;:</strong> opt-out des
              notifications email depuis Paramètres.
            </li>
            <li>
              <strong>Droit de réclamation&nbsp;:</strong> auprès de la CNIL
              ({' '}
              <a
                href="https://www.cnil.fr"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-500 hover:underline"
              >
                cnil.fr
              </a>
              ).
            </li>
          </ul>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Pour exercer ces droits, écrivez à{' '}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>{' '}
            ou utilisez les outils intégrés dans l'application.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            7. Cookies et traceurs
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.appName} n'utilise <strong>aucun cookie publicitaire</strong>{' '}
            ni traceur tiers. Nous utilisons uniquement&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>
              <strong>Cookies techniques essentiels</strong> pour maintenir
              votre session connectée (Supabase Auth).
            </li>
            <li>
              <strong>localStorage</strong> pour mémoriser votre thème
              (clair/sombre) et vos préférences UI.
            </li>
            <li>
              <strong>Plausible Analytics</strong> pour des statistiques
              d'audience anonymes&nbsp;: pas de cookie, pas de fingerprinting,
              pas de tracking entre sites.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            8. Sécurité
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Vos données sont chiffrées en transit (HTTPS) et au repos (chiffrement
            disque Supabase). Les mots de passe sont hachés avec bcrypt. L'accès
            aux données est cloisonné par utilisateur grâce à des règles{' '}
            <em>Row Level Security</em> PostgreSQL. Aucun employé{' '}
            {publisher.tradeName} ne peut consulter vos produits, recettes ou
            listes de courses sans intervention explicite de votre part.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            9. Modifications
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Cette politique peut être modifiée pour refléter les évolutions du
            service ou de la réglementation. La date de dernière mise à jour
            figure en haut de page. En cas de modification substantielle, vous
            serez informé par email.
          </p>
        </section>

        <p className="text-sm text-gray-500 dark:text-gray-400 pt-4 border-t border-light-border dark:border-dark-border">
          Voir aussi&nbsp;:{' '}
          <Link to="/mentions-legales" className="text-brand-500 hover:underline">
            Mentions légales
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
