import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import {
  BarChart3,
  Package,
  AlertTriangle,
  ChefHat,
  ShoppingCart,
  Sparkles,
  Star,
  Leaf,
  Euro,
  Recycle,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useTheme } from '../contexts/ThemeContext.jsx'
import { useStats } from '../hooks/useStats.js'
import Button from '../components/ui/Button.jsx'
import { cn } from '../lib/utils.js'

const KPI_CARDS = [
  {
    key: 'products',
    label: 'Produits au frigo',
    icon: Package,
    iconBg: 'bg-brand-100 dark:bg-brand-900/30',
    fg: 'text-brand-600 dark:text-brand-400',
  },
  {
    key: 'urgent',
    label: 'À consommer vite',
    icon: AlertTriangle,
    iconBg: 'bg-dlc-urgent/15',
    fg: 'text-dlc-urgent',
  },
  {
    key: 'recipesThisMonth',
    label: 'Recettes ce mois',
    icon: ChefHat,
    iconBg: 'bg-brand-100 dark:bg-brand-900/30',
    fg: 'text-brand-600 dark:text-brand-400',
  },
  {
    key: 'shopping',
    label: 'Liste de courses',
    icon: ShoppingCart,
    iconBg: 'bg-blue-100 dark:bg-blue-900/30',
    fg: 'text-blue-600 dark:text-blue-400',
  },
]

function KpiCard({ icon: Icon, label, value, iconBg, fg }) {
  return (
    <div className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-5">
      <div className="flex items-center gap-4">
        <div
          className={cn(
            'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
            iconBg,
          )}
          aria-hidden="true"
        >
          <Icon size={24} className={fg} />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-gray-600 dark:text-gray-400">{label}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white leading-tight">
            {value}
          </p>
        </div>
      </div>
    </div>
  )
}

function ChartCard({ title, subtitle, children, empty }) {
  return (
    <section className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-5">
      <header className="mb-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {subtitle}
          </p>
        )}
      </header>
      {empty ? (
        <div className="h-64 flex flex-col items-center justify-center text-center text-gray-500 dark:text-gray-400">
          <Sparkles size={32} aria-hidden="true" className="mb-2 opacity-50" />
          <p className="text-sm">{empty}</p>
        </div>
      ) : (
        <div className="h-64">{children}</div>
      )}
    </section>
  )
}

function StatsSkeleton() {
  return (
    <div role="status" aria-label="Chargement des stats">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            aria-hidden="true"
            className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-5 animate-pulse h-24"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            aria-hidden="true"
            className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-5 animate-pulse h-80"
          />
        ))}
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  )
}

function UnauthenticatedLanding() {
  return (
    <>
      <Helmet>
        <title>Stats — AntiGaspi</title>
      </Helmet>
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <BarChart3 className="text-brand-500 mx-auto mb-4" size={64} />
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Connecte-toi pour voir tes stats
        </h1>
        <Link to="/login">
          <Button>Se connecter</Button>
        </Link>
      </div>
    </>
  )
}

export default function Stats() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { isDark } = useTheme()
  const {
    loading: statsLoading,
    kpis,
    savings,
    dlcDistribution,
    categoriesDistribution,
    recipesByMonth,
    savingsByMonth,
    shoppingProgress,
  } = useStats()

  const eurFormatter = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: savings?.eurSaved >= 100 ? 0 : 2,
  })
  const kgFormatter = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
  })

  if (!authLoading && !isAuthenticated) {
    return <UnauthenticatedLanding />
  }

  // Couleurs adaptées au thème pour les graphes recharts
  const axisColor = isDark ? '#9CA3AF' : '#6B7280'
  const gridColor = isDark ? '#2A2A2A' : '#E5E7EB'
  const tooltipStyle = {
    backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '0.875rem',
    color: isDark ? '#FFFFFF' : '#111827',
  }

  const showSkeleton = authLoading || statsLoading

  return (
    <>
      <Helmet>
        <title>Stats — AntiGaspi</title>
        <meta
          name="description"
          content="Suis ton anti-gaspi : produits, recettes générées, liste de courses."
        />
      </Helmet>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-1 flex items-center gap-2">
            <BarChart3 className="text-brand-500" size={32} aria-hidden="true" />
            Statistiques
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Une vue d'ensemble de ton anti-gaspi.
          </p>
        </header>

        {showSkeleton ? (
          <StatsSkeleton />
        ) : (
          <>
            <section
              aria-label="Mon impact anti-gaspi"
              className="mb-8"
            >
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <Leaf className="text-brand-500" size={20} aria-hidden="true" />
                Mon impact anti-gaspi
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KpiCard
                  icon={Leaf}
                  label="Aliments sauvés"
                  value={`${kgFormatter.format(savings.kgSaved)} kg`}
                  iconBg="bg-dlc-ok/15"
                  fg="text-dlc-ok"
                />
                <KpiCard
                  icon={Euro}
                  label="Économies estimées"
                  value={eurFormatter.format(savings.eurSaved)}
                  iconBg="bg-brand-100 dark:bg-brand-900/30"
                  fg="text-brand-600 dark:text-brand-400"
                />
                <KpiCard
                  icon={Recycle}
                  label="Taux d'efficacité"
                  value={
                    savings.efficiency === null
                      ? '—'
                      : `${savings.efficiency}%`
                  }
                  iconBg="bg-blue-100 dark:bg-blue-900/30"
                  fg="text-blue-600 dark:text-blue-400"
                />
              </div>
              {savings.consumedCount + savings.disposedCount === 0 ? (
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                  Marque tes produits comme « consommés » pour suivre tes
                  économies. Chaque produit jeté compte aussi.
                </p>
              ) : (
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                  {savings.consumedCount} consommé
                  {savings.consumedCount > 1 ? 's' : ''}
                  {' · '}
                  {savings.disposedCount} jeté
                  {savings.disposedCount > 1 ? 's' : ''}
                  {savings.kgWasted > 0
                    ? ` · ${kgFormatter.format(savings.kgWasted)} kg gaspillés (${eurFormatter.format(savings.eurWasted)})`
                    : ''}
                </p>
              )}
            </section>

            <section
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
              aria-label="Indicateurs cl\u00e9s"
            >
              {KPI_CARDS.map((card) => (
                <KpiCard
                  key={card.key}
                  icon={card.icon}
                  label={card.label}
                  value={kpis[card.key]}
                  iconBg={card.iconBg}
                  fg={card.fg}
                />
              ))}
            </section>

            <section
              className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4"
              aria-label="Graphiques principaux"
            >
              <ChartCard
                title="Recettes générées"
                subtitle="6 derniers mois"
                empty={
                  recipesByMonth.every((m) => m.count === 0)
                    ? 'Aucune recette générée pour l\u2019instant.'
                    : null
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={recipesByMonth}
                    margin={{ top: 12, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={gridColor}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? '#26262640' : '#F3F4F640' }}
                      contentStyle={tooltipStyle}
                      formatter={(value) => [`${value} recette${value > 1 ? 's' : ''}`, '']}
                      labelFormatter={(label) => `Mois : ${label}`}
                    />
                    <Bar
                      dataKey="count"
                      fill="#10B981"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Répartition DLC"
                subtitle="Statut des produits actuels"
                empty={dlcDistribution.length === 0 ? 'Frigo vide.' : null}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dlcDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="55%"
                      outerRadius="85%"
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {dlcDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value, name) => [
                        `${value} produit${value > 1 ? 's' : ''}`,
                        name,
                      ]}
                    />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      wrapperStyle={{ color: axisColor, fontSize: 13 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
            </section>

            <section
              className="grid grid-cols-1 lg:grid-cols-2 gap-4"
              aria-label="Graphiques secondaires"
            >
              <ChartCard
                title="Top catégories"
                subtitle="Produits par catégorie (max 8)"
                empty={
                  categoriesDistribution.length === 0
                    ? 'Aucune catégorie renseignée.'
                    : null
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoriesDistribution}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={gridColor}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={100}
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? '#26262640' : '#F3F4F640' }}
                      contentStyle={tooltipStyle}
                      formatter={(value) => [
                        `${value} produit${value > 1 ? 's' : ''}`,
                        '',
                      ]}
                    />
                    <Bar
                      dataKey="value"
                      fill="#34D399"
                      radius={[0, 8, 8, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Liste de courses"
                subtitle={`${shoppingProgress.checked} cochés sur ${kpis.shopping}`}
                empty={kpis.shopping === 0 ? 'Liste vide.' : null}
              >
                <div className="h-full flex flex-col justify-center items-center px-6">
                  <div className="relative w-full max-w-sm">
                    <div className="h-3 rounded-full bg-light-input dark:bg-dark-input overflow-hidden">
                      <div
                        className="h-full bg-brand-500 transition-all duration-500 ease-out"
                        style={{ width: `${shoppingProgress.percent}%` }}
                        role="progressbar"
                        aria-valuenow={shoppingProgress.percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      />
                    </div>
                    <p className="mt-4 text-center text-4xl font-bold text-brand-500">
                      {shoppingProgress.percent}%
                    </p>
                    <p className="text-center text-sm text-gray-500 dark:text-gray-400">
                      des courses faites
                    </p>
                  </div>
                  <div className="mt-6 grid grid-cols-2 gap-4 w-full max-w-sm">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        {shoppingProgress.pending}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        à acheter
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-brand-500">
                        {shoppingProgress.checked}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        cochés
                      </p>
                    </div>
                  </div>
                </div>
              </ChartCard>
            </section>

            <section className="mt-4" aria-label="\u00c9volution anti-gaspi">
              <ChartCard
                title="Évolution anti-gaspi"
                subtitle="Kg sauvés vs kg gaspillés (6 derniers mois)"
                empty={
                  savingsByMonth.every(
                    (m) => m.kgSaved === 0 && m.kgWasted === 0,
                  )
                    ? 'Pas encore assez de données. Marque tes produits comme « consommés » ou « jetés ».'
                    : null
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={savingsByMonth}
                    margin={{ top: 12, right: 8, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={gridColor}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                      tickFormatter={(v) => `${v} kg`}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? '#26262640' : '#F3F4F640' }}
                      contentStyle={tooltipStyle}
                      formatter={(value, name) => [
                        `${kgFormatter.format(value)} kg`,
                        name,
                      ]}
                      labelFormatter={(label) => `Mois : ${label}`}
                    />
                    <Legend
                      iconType="circle"
                      wrapperStyle={{ color: axisColor, fontSize: 13 }}
                    />
                    <Bar
                      dataKey="kgSaved"
                      name="Sauvés"
                      fill="#10B981"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={36}
                    />
                    <Bar
                      dataKey="kgWasted"
                      name="Gaspillés"
                      fill="#EF4444"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </section>

            {/* Petit footer info */}
            <p className="mt-8 flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <Star size={14} aria-hidden="true" />
              {kpis.favorites > 0
                ? `Tu as ${kpis.favorites} recette${kpis.favorites > 1 ? 's' : ''} favorite${kpis.favorites > 1 ? 's' : ''}.`
                : 'Pense à mettre tes recettes préférées en favoris.'}
            </p>
          </>
        )}
      </div>
    </>
  )
}
