import { Package, Edit, Trash2, AlertTriangle } from 'lucide-react'
import { cn } from '../../lib/utils.js'

/**
 * Carte produit pour le frigo AntiGaspi.
 *
 * Attend un produit déjà décoré par useFridge() avec :
 *  - dlcStatus        : 'urgent' | 'warning' | 'ok'
 *  - daysUntilExpiry  : nombre (négatif si périmé) ou null
 *
 * @param {object} props
 * @param {object} props.product
 * @param {(p: object) => void} [props.onEdit]
 * @param {(p: object) => void} [props.onDelete]
 */

const STATUS_BADGE_BG = {
  urgent: 'bg-dlc-urgent',
  warning: 'bg-dlc-warning',
  ok: 'bg-dlc-ok',
}

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
})

/**
 * Formate la quantité affichée (ex: "1 unité", "2 unités", "200 g")
 */
function formatQuantity(quantity, unit) {
  if (quantity === null || quantity === undefined) return null
  if (!unit || unit === 'piece') {
    return Number(quantity) <= 1 ? `${quantity} unité` : `${quantity} unités`
  }
  return `${quantity} ${unit}`
}

/**
 * Texte du badge DLC selon le statut et le nombre de jours restants
 */
function formatBadgeLabel(product) {
  const { daysUntilExpiry, expiry_date: expiryDate, dlcStatus } = product

  if (daysUntilExpiry === null || daysUntilExpiry === undefined) {
    return 'Sans DLC'
  }

  if (daysUntilExpiry < 0) {
    const n = Math.abs(daysUntilExpiry)
    return n === 1 ? 'Périmé hier' : `Périmé depuis ${n} j`
  }

  if (daysUntilExpiry === 0) return "Périme aujourd'hui"
  if (daysUntilExpiry === 1) return 'Périme demain'

  if (dlcStatus === 'warning') {
    return `Dans ${daysUntilExpiry} jours`
  }

  if (expiryDate) {
    const date = new Date(expiryDate)
    if (!Number.isNaN(date.getTime())) {
      return `Le ${dateFormatter.format(date)}`
    }
  }

  return `Dans ${daysUntilExpiry} jours`
}

export default function ProductCard({ product, onEdit, onDelete }) {
  const {
    name,
    brand,
    quantity,
    unit,
    image_url: imageUrl,
    dlcStatus = 'ok',
    daysUntilExpiry,
  } = product

  const isExpired =
    typeof daysUntilExpiry === 'number' && daysUntilExpiry < 0

  const badgeBg = STATUS_BADGE_BG[dlcStatus] ?? STATUS_BADGE_BG.ok
  const badgeLabel = formatBadgeLabel(product)
  const quantityLabel = formatQuantity(quantity, unit)

  return (
    <article
      className={cn(
        'relative flex items-center gap-4 p-4 rounded-2xl shadow-xl',
        'bg-light-card dark:bg-dark-card',
        'transition-all duration-200 ease-in-out hover:scale-[1.02]',
        isExpired && 'opacity-90',
      )}
    >
      {/* Image ou fallback emerald */}
      <div className="shrink-0">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className="w-16 h-16 rounded-xl object-cover bg-light-input dark:bg-dark-input"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-16 h-16 rounded-xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center"
          >
            <Package size={28} className="text-brand-600 dark:text-brand-400" />
          </div>
        )}
      </div>

      {/* Infos produit */}
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-gray-900 dark:text-white truncate">
          {name}
        </h3>
        {brand && (
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
            {brand}
          </p>
        )}
        {quantityLabel && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {quantityLabel}
          </p>
        )}
      </div>

      {/* Badge DLC + actions */}
      <div className="flex flex-col items-end gap-2 shrink-0">
        <span
          data-testid="dlc-badge"
          className={cn(
            'inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold text-white',
            badgeBg,
          )}
          aria-label={`Statut DLC : ${badgeLabel}`}
        >
          {dlcStatus === 'urgent' && (
            <AlertTriangle size={12} aria-hidden="true" />
          )}
          <span>{badgeLabel}</span>
        </span>

        {(onEdit || onDelete) && (
          <div className="flex items-center gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(product)}
                aria-label={`Modifier ${name}`}
                className={cn(
                  'p-2 rounded-xl transition-colors',
                  'text-gray-500 dark:text-gray-400 hover:text-brand-500',
                  'hover:bg-light-hover dark:hover:bg-dark-hover',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                )}
              >
                <Edit size={18} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(product)}
                aria-label={`Supprimer ${name}`}
                className={cn(
                  'p-2 rounded-xl transition-colors',
                  'text-gray-500 dark:text-gray-400 hover:text-dlc-urgent',
                  'hover:bg-light-hover dark:hover:bg-dark-hover',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-dlc-urgent',
                )}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Overlay diagonal "Périmé" */}
      {isExpired && (
        <div
          aria-hidden="true"
          data-testid="expired-overlay"
          className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
        >
          <div className="absolute inset-0 bg-dlc-urgent/10" />
          <span
            className={cn(
              'absolute top-3 -right-8 rotate-45',
              'bg-dlc-urgent text-white text-xs font-bold uppercase tracking-wider',
              'px-10 py-1 shadow-md',
            )}
          >
            Périmé
          </span>
        </div>
      )}
    </article>
  )
}
