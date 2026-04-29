import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Download, Trash2, Mail } from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'

export default function Settings() {
  const { user, signOut } = useAuth()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleExport = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase.functions.invoke('export-user-data')
      if (error) throw error
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `export-${user.id}-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Vos données ont été exportées')
    } catch (e) {
      toast.error('Erreur lors de l\'export')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    setLoading(true)
    try {
      const { error } = await supabase.functions.invoke('delete-user-account')
      if (error) throw error
      await signOut()
      toast.success('Votre compte a été supprimé')
    } catch (e) {
      toast.error('Erreur lors de la suppression')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Paramètres — JavaChrist</title>
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">Paramètres</h1>

        {/* Compte */}
        <section className="card space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Mail size={20} className="text-brand-500" />
            Mon compte
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Email : <span className="font-medium text-gray-900 dark:text-white">{user?.email}</span>
          </p>
        </section>

        {/* Export RGPD */}
        <section className="card space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Download size={20} className="text-brand-500" />
            Exporter mes données
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Téléchargez l'ensemble de vos données au format JSON. Conformément au RGPD, vous
            pouvez exporter vos données à tout moment.
          </p>
          <Button onClick={handleExport} loading={loading} icon={Download}>
            Télécharger mes données
          </Button>
        </section>

        {/* Suppression compte */}
        <section className="card space-y-3 border-2 border-red-500/30">
          <h2 className="text-xl font-bold text-red-500 flex items-center gap-2">
            <Trash2 size={20} />
            Zone dangereuse
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            La suppression de votre compte est <strong>irréversible</strong>. Toutes vos données
            seront effacées définitivement.
          </p>
          <Button
            variant="danger"
            onClick={() => setConfirmDelete(true)}
            icon={Trash2}
          >
            Supprimer mon compte
          </Button>
        </section>
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Supprimer définitivement votre compte ?"
        message="Cette action est irréversible. Toutes vos données seront effacées et ne pourront pas être récupérées."
        confirmText="Oui, supprimer"
        cancelText="Annuler"
        variant="danger"
        loading={loading}
      />
    </>
  )
}
