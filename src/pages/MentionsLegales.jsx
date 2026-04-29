import { Helmet } from 'react-helmet-async'

export default function MentionsLegales() {
  return (
    <>
      <Helmet>
        <title>Mentions légales — JavaChrist</title>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 prose dark:prose-invert prose-headings:text-gray-900 dark:prose-headings:text-white prose-p:text-gray-700 dark:prose-p:text-gray-300">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-8">Mentions légales</h1>

        <section className="space-y-3 mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Éditeur du site</h2>
          <p className="text-gray-700 dark:text-gray-300">
            <strong>JavaChrist</strong> — Christian<br />
            Email :{' '}
            <a href="mailto:contact@javachrist.fr" className="link">
              contact@javachrist.fr
            </a>
            <br />
            Site web :{' '}
            <a
              href="https://javachrist.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              javachrist.fr
            </a>
          </p>
        </section>

        <section className="space-y-3 mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Hébergement</h2>
          <p className="text-gray-700 dark:text-gray-300">
            Vercel Inc. — 340 S Lemon Ave #4133, Walnut, CA 91789, États-Unis
          </p>
          <p className="text-gray-700 dark:text-gray-300">
            Backend : Supabase Inc. — 970 Toa Payoh North #07-04, Singapore 318992
          </p>
        </section>

        <section className="space-y-3 mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Propriété intellectuelle</h2>
          <p className="text-gray-700 dark:text-gray-300">
            L'ensemble des contenus présents sur cette application (textes, images, logo, code) est
            la propriété exclusive de JavaChrist, sauf mention contraire. Toute reproduction sans
            autorisation préalable est interdite.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Contact</h2>
          <p className="text-gray-700 dark:text-gray-300">
            Pour toute question :{' '}
            <a href="mailto:contact@javachrist.fr" className="link">
              contact@javachrist.fr
            </a>
          </p>
        </section>
      </div>
    </>
  )
}
