import { Helmet } from 'react-helmet-async'

export default function CGU() {
  return (
    <>
      <Helmet>
        <title>Conditions générales d'utilisation — JavaChrist</title>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
          Conditions générales d'utilisation
        </h1>

        <p className="text-sm text-gray-500">Dernière mise à jour : à compléter</p>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 1 — Objet
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Les présentes conditions générales régissent l'utilisation de l'application JavaChrist
            (ci-après « le Service »).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 2 — Acceptation
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            En créant un compte, vous acceptez sans réserve les présentes conditions générales
            d'utilisation.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 3 — Compte utilisateur
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Vous êtes responsable de la confidentialité de votre mot de passe. Toute action
            effectuée depuis votre compte est réputée effectuée par vous.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 4 — Disponibilité
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Le Service est fourni « tel quel ». Nous mettons tout en œuvre pour assurer une
            disponibilité maximale, sans garantie d'absence d'interruption.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 5 — Limitation de responsabilité
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            JavaChrist ne saurait être tenu responsable des dommages indirects résultant de
            l'utilisation du Service.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Article 6 — Loi applicable
          </h2>
          <p className="text-gray-700 dark:text-gray-300">
            Les présentes CGU sont régies par le droit français. Tout litige relatif à leur
            application relève de la compétence exclusive des tribunaux français.
          </p>
        </section>
      </div>
    </>
  )
}
