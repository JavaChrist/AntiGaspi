import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { LEGAL_INFO } from '../lib/legal-info.js'

const NBSP = '\u00a0'

export default function CGU() {
  const { publisher, lastUpdate } = LEGAL_INFO

  return (
    <>
      <Helmet>
        <title>Conditions générales d'utilisation — AntiGaspi</title>
        <meta
          name="description"
          content="Conditions générales d'utilisation de l'application AntiGaspi."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
            Conditions générales d'utilisation
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Dernière mise à jour&nbsp;: {lastUpdate}
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 1 — Objet
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les présentes conditions générales (ci-après «{NBSP}CGU{NBSP}»)
            définissent les modalités d'utilisation de l'application{' '}
            {publisher.appName}, service en ligne édité par{' '}
            {publisher.legalName} permettant de gérer les produits de votre
            frigo, recevoir des alertes sur les dates de péremption, générer
            des recettes anti-gaspi et partager un frigo avec votre foyer.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 2 — Acceptation
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En créant un compte ou en utilisant {publisher.appName}, vous
            acceptez sans réserve les présentes CGU. Si vous êtes mineur, vous
            déclarez avoir obtenu l'accord préalable de vos représentants
            légaux.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 3 — Compte utilisateur
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            La création d'un compte requiert une adresse email valide et un
            mot de passe d'au moins 8 caractères. Vous êtes responsable&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>de la confidentialité de vos identifiants&nbsp;;</li>
            <li>
              de toutes les actions effectuées depuis votre compte&nbsp;;
            </li>
            <li>
              de l'exactitude des informations que vous renseignez (DLC,
              quantités, allergènes le cas échéant).
            </li>
          </ul>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En cas d'utilisation non autorisée de votre compte, prévenez-nous
            immédiatement à{' '}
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
            Article 4 — Plans d'abonnement
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.appName} propose deux plans&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>
              <strong>Plan gratuit (Free)&nbsp;:</strong> jusqu'à 30 produits
              dans le frigo, 5 recettes IA par mois, frigo solo (sans mode
              famille).
            </li>
            <li>
              <strong>Plan Premium (2,99{NBSP}€/mois)&nbsp;:</strong> produits
              et recettes illimités, mode famille, notifications DLC, statistiques
              avancées. Voir les{' '}
              <Link to="/cgv" className="text-brand-500 hover:underline">
                conditions générales de vente
              </Link>{' '}
              pour les modalités de souscription.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 5 — Fonctionnalités basées sur l'intelligence artificielle
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les recettes générées par {publisher.appName} sont produites par
            un modèle d'intelligence artificielle (Mistral AI). Elles sont
            fournies à titre indicatif et ne constituent pas un conseil
            nutritionnel ou médical.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            <strong>L'utilisateur reste responsable</strong> de la vérification
            des recettes générées avant de les cuisiner, en particulier en cas
            d'allergies, intolérances alimentaires ou régimes spécifiques.
            {publisher.tradeName} ne saurait être tenu responsable d'incidents
            liés à la consommation des plats préparés à partir de ces recettes.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 6 — Données saisies par l'utilisateur
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Vous restez propriétaire de l'ensemble des données que vous
            saisissez (produits, photos, recettes favorites, listes de
            courses). Vous nous concédez uniquement un droit limité d'usage
            technique aux fins strictes de fourniture du service.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le traitement de vos données est détaillé dans la{' '}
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
            Article 7 — Mode famille (Premium)
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            En invitant un membre dans votre foyer, vous l'autorisez à&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>consulter et modifier les produits du frigo partagé&nbsp;;</li>
            <li>ajouter et cocher des éléments dans la liste de courses&nbsp;;</li>
            <li>générer des recettes basées sur le frigo commun&nbsp;;</li>
            <li>recevoir les notifications DLC du foyer.</li>
          </ul>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Vous êtes seul responsable des invitations émises. Vous pouvez
            retirer un membre à tout moment depuis la page «{NBSP}
            Mon{NBSP}foyer{NBSP}».
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 8 — Comportements interdits
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Sont strictement interdits, sous peine de suspension immédiate du
            compte&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>la création de comptes multiples pour contourner les quotas du plan gratuit&nbsp;;</li>
            <li>l'usage automatisé de l'API non autorisé (scraping, bots)&nbsp;;</li>
            <li>la diffusion de contenus illicites, haineux ou diffamatoires&nbsp;;</li>
            <li>toute tentative d'intrusion dans les systèmes ou de contournement des limites techniques&nbsp;;</li>
            <li>la revente ou redistribution du service à des tiers.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 9 — Disponibilité du service
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Le service est fourni «{NBSP}en l'état{NBSP}». {publisher.tradeName}{' '}
            met tout en œuvre pour assurer la disponibilité du service mais
            ne garantit pas une disponibilité ininterrompue. Des opérations
            de maintenance, mises à jour ou indisponibilités de prestataires
            tiers (Mistral AI, Mollie, Resend, Supabase) peuvent entraîner
            des interruptions temporaires.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 10 — Suspension et résiliation
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Vous pouvez supprimer votre compte à tout moment depuis la page{' '}
            «{NBSP}Paramètres{NBSP}». La suppression est immédiate et
            définitive&nbsp;: l'ensemble de vos données est effacé.
          </p>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.tradeName} se réserve le droit de suspendre ou
            supprimer un compte en cas de manquement aux présentes CGU,
            après notification par email lorsque cela est possible.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 11 — Propriété intellectuelle
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            La marque, le logo, le code source, le design et les contenus
            éditoriaux de {publisher.appName} sont la propriété exclusive de{' '}
            {publisher.tradeName}. Toute reproduction non autorisée est
            interdite.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 12 — Limitation de responsabilité
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.tradeName} ne saurait être tenu responsable&nbsp;:
          </p>
          <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 ml-2">
            <li>des dommages indirects résultant de l'utilisation du service&nbsp;;</li>
            <li>des erreurs de saisie des dates de péremption par l'utilisateur&nbsp;;</li>
            <li>des conséquences de la consommation d'aliments périmés non détectés à temps&nbsp;;</li>
            <li>des conséquences nutritionnelles ou allergiques des recettes générées par IA.</li>
          </ul>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            La responsabilité de {publisher.tradeName} est, en tout état de
            cause, limitée au montant total des sommes effectivement payées
            par l'utilisateur au cours des 12 derniers mois.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 13 — Modification des CGU
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {publisher.tradeName} se réserve le droit de modifier les
            présentes CGU. Les utilisateurs seront informés par email au
            moins 15 jours avant l'entrée en vigueur des nouvelles conditions.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 14 — Loi applicable
          </h2>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            Les présentes CGU sont régies par le droit français. Tout litige
            relatif à leur application relève de la compétence exclusive des
            tribunaux français.
          </p>
        </section>

        <p className="text-sm text-gray-500 dark:text-gray-400 pt-4 border-t border-light-border dark:border-dark-border">
          Voir aussi&nbsp;:{' '}
          <Link to="/mentions-legales" className="text-brand-500 hover:underline">
            Mentions légales
          </Link>{' '}
          •{' '}
          <Link to="/politique-confidentialite" className="text-brand-500 hover:underline">
            Confidentialité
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
