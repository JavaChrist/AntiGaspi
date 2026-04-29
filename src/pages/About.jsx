import { Helmet } from 'react-helmet-async'
import { Heart, Github, Mail } from 'lucide-react'

export default function About() {
  return (
    <>
      <Helmet>
        <title>À propos — JavaChrist</title>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        {/* Avatar Christian (mise en avant ici) */}
        <img
          src="/icones/avatar-christian.png"
          alt="Christian — JavaChrist"
          className="w-32 h-32 mx-auto rounded-full mb-6 ring-4 ring-brand-500/30"
        />

        <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
          Salut, moi c'est <span className="text-brand-500">Christian</span>
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400 mb-8 leading-relaxed">
          Je conçois et développe des applications React modernes, accessibles et bien pensées,
          sous la marque <strong className="text-brand-500">JavaChrist</strong>. Cette app fait
          partie de cet écosystème.
        </p>

        {/* Logo JavaChrist */}
        <div className="flex items-center justify-center gap-3 mb-10">
          <img src="/icones/logo-javachrist.png" alt="JavaChrist" className="h-10 w-auto" />
          <span className="text-2xl font-bold text-gray-900 dark:text-white">JavaChrist</span>
        </div>

        {/* Liens */}
        <div className="flex flex-wrap justify-center gap-3 mb-12">
          <a
            href="https://javachrist.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex items-center gap-2"
          >
            <Heart size={18} />
            javachrist.fr
          </a>
          <a
            href="mailto:contact@javachrist.fr"
            className="btn-secondary inline-flex items-center gap-2"
          >
            <Mail size={18} />
            Me contacter
          </a>
          <a
            href="https://github.com/javachrist"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex items-center gap-2"
          >
            <Github size={18} />
            GitHub
          </a>
        </div>

        <p className="text-sm text-gray-500 dark:text-gray-500">
          Stack : React · Tailwind · Supabase · Mollie · Resend · Vercel
        </p>
      </div>
    </>
  )
}
