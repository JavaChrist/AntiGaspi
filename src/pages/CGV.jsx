import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { LEGAL_INFO } from '../lib/legal-info.js'

const NBSP = '\u00a0'

export default function CGV() {
  const { publisher, premium, mediator, lastUpdate } = LEGAL_INFO

  return (
    <>
      <Helmet>
        <title>Conditions générales de vente — AntiGaspi</title>
        <meta
          name="description"
          content="Conditions générales de vente de l'abonnement AntiGaspi Premium (2,99 €/mois)."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
            Conditions générales de vente
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Dernière mise à jour&nbsp;: {lastUpdate}
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les présentes conditions générales de vente (ci-après «{NBSP}CGV{NBSP}»)
            régissent les relations contractuelles entre {publisher.legalName} et
            tout utilisateur souhaitant souscrire à l'abonnement Premium de
            l'application {publisher.appName} (ci-après «{NBSP}le Client{NBSP}»).
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 1 — Identification du vendeur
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
            Site&nbsp;:{' '}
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
            Article 2 — Description du service
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            L'abonnement {publisher.appName} Premium est un service numérique en
            ligne donnant accès à des fonctionnalités étendues de l'application :
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>Nombre de produits illimité dans le frigo</li>
            <li>Génération illimitée de recettes par intelligence artificielle</li>
            <li>Mode famille avec invitations et frigo partagé</li>
            <li>Notifications email personnalisées sur les dates de péremption</li>
            <li>Statistiques avancées et historique complet</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 3 — Prix et modalités de paiement
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le prix de l'abonnement Premium est de{' '}
            <strong>{premium.priceMonthlyEur.toFixed(2).replace('.', ',')}{NBSP}€ TTC</strong>{' '}
            par mois, prélevé automatiquement à la date anniversaire de la
            souscription. {LEGAL_INFO.vat.notice}.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le paiement est effectué via le prestataire {premium.paymentProvider},
            qui sécurise la transaction. Aucune donnée bancaire n'est stockée par{' '}
            {publisher.tradeName}.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les moyens de paiement acceptés sont&nbsp;: carte bancaire (Visa,
            Mastercard, American Express), Apple{NBSP}Pay, iDEAL, Bancontact, et
            autres moyens proposés par Mollie.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 4 — Durée et renouvellement
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            L'abonnement est conclu pour une durée d'<strong>un mois</strong>,
            renouvelable par tacite reconduction par périodes successives d'un
            mois. La facturation est {premium.billingFrequency}.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le Client peut résilier son abonnement à tout moment depuis la page
            «{NBSP}Premium{NBSP}» de l'application. La résiliation prend effet à la
            fin de la période en cours&nbsp;: aucun nouveau prélèvement n'est
            effectué, et le Client conserve l'accès aux fonctionnalités Premium
            jusqu'à cette date.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 5 — Droit de rétractation
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Conformément à l'<strong>article L221-28 1° du Code de la
            consommation</strong>, le droit de rétractation ne peut être exercé
            pour les contrats de fourniture de contenu numérique non fourni sur
            un support matériel dont l'exécution a commencé après accord exprès
            préalable du Client.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En souscrivant à l'abonnement Premium, le Client demande
            expressément l'exécution immédiate du service et renonce à son droit
            de rétractation.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 6 — Remboursement
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En cas de problème technique imputable à {publisher.tradeName}{' '}
            empêchant l'utilisation effective du service Premium pendant plus de
            72 heures consécutives, le Client peut demander un remboursement
            prorata temporis par email à{' '}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>
            .
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Hors ce cas, aucun remboursement ne sera effectué pour les
            mensualités déjà prélevées.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 7 — Suspension et résiliation
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.tradeName} se réserve le droit de suspendre ou résilier
            l'abonnement Premium en cas de non-respect des{' '}
            <Link to="/cgu" className="text-brand-500 hover:underline">
              conditions générales d'utilisation
            </Link>
            , de fraude au paiement, ou d'usage abusif manifeste du service. Une
            notification sera envoyée par email au Client.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En cas d'échec de paiement (carte expirée, plafond atteint, etc.),
            l'abonnement passe automatiquement en statut{' '}
            «{NBSP}suspendu{NBSP}». Le Client dispose de 7 jours pour régulariser
            sa situation, après quoi l'abonnement est définitivement résilié et
            le compte repasse en plan gratuit.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 8 — Disponibilité du service
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.tradeName} s'engage à mettre en œuvre les moyens
            raisonnables pour assurer une disponibilité maximale du service. Une
            interruption planifiée pourra avoir lieu pour les besoins de
            maintenance, et sera notifiée dans la mesure du possible.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le service «{NBSP}génération de recettes{NBSP}» repose sur un
            prestataire d'intelligence artificielle externe (Mistral AI). Une
            indisponibilité temporaire de ce prestataire ne constitue pas un
            motif de remboursement.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 9 — Données personnelles
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les données collectées dans le cadre de la souscription Premium
            (email, identifiants Mollie, historique de paiements) sont traitées
            conformément à notre{' '}
            <Link
              to="/politique-confidentialite"
              className="text-brand-500 hover:underline"
            >
              politique de confidentialité
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 10 — Réclamation et médiation
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En cas de litige, le Client est invité à contacter d'abord{' '}
            {publisher.tradeName} par email à{' '}
            <a
              href={`mailto:${publisher.contactEmail}`}
              className="text-brand-500 hover:underline"
            >
              {publisher.contactEmail}
            </a>{' '}
            afin de rechercher une solution amiable.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            À défaut d'accord amiable, conformément à l'article L612-1 du Code
            de la consommation, le Client peut recourir gratuitement au
            médiateur de la consommation suivant&nbsp;:
          </p>
          <p className="text-gray-700 dark:text-gray-300 ml-4">
            <strong>{mediator.name}</strong>
            <br />
            {mediator.address}
            <br />
            {mediator.website && mediator.website.startsWith('http') ? (
              <a
                href={mediator.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-500 hover:underline"
              >
                {mediator.website}
              </a>
            ) : (
              mediator.website
            )}
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le Client peut également utiliser la plateforme européenne de
            règlement en ligne des litiges&nbsp;:{' '}
            <a
              href="https://ec.europa.eu/consumers/odr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-500 hover:underline"
            >
              https://ec.europa.eu/consumers/odr
            </a>
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 11 — Loi applicable et juridiction
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les présentes CGV sont régies par le droit français. À défaut de
            résolution amiable, tout litige relatif à leur formation, exécution
            ou interprétation relèvera de la compétence des tribunaux français.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 12 — Modification des CGV
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.tradeName} se réserve le droit de modifier les présentes
            CGV. Toute modification fera l'objet d'une notification au Client
            par email au moins 30 jours avant son entrée en vigueur. Le Client
            qui n'accepterait pas les nouvelles conditions est libre de
            résilier son abonnement avant cette date.
          </p>
        </section>
      </div>
    </>
  )
}
