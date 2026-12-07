import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'
import { getWalletDaily } from '@/lib/api'
import { dailyBars, formatCount, formatDay, formatMonth, formatRupees } from '@/lib/wallet'
import { BRAND_COLORS } from '@/components/charts/brandChartTheme'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorBox, Section } from './parts'

const COLORS = { charged: BRAND_COLORS.primary, shadow: BRAND_COLORS.lavender, other: BRAND_COLORS.warning }

function Legend({ color, label }) {
  return (
    <span className="flex items-center gap-1">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} /> {label}
    </span>
  )
}

const LAST_30 = 'last30'

// client: one colour per bar and no charged/shadow split (internal ledger states).
// months: summary.months (newest first) for the filter: the last 30 days, or any
// month with usage, with that month's total, bundles and customers.
export function DailyChart({ client = false, months = [] }) {
  const [period, setPeriod] = useState(LAST_30)
  const month = period === LAST_30 ? null : period
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['wallet', 'daily', month || 30],
    queryFn: () => getWalletDaily(30, month),
  })
  const bars = dailyBars(data?.days)
  const total = bars.reduce((s, b) => s + b.amount, 0)
  const bundles = bars.reduce((s, b) => s + b.bundles, 0)
  const customers = month ? months.find(m => m.month === month)?.customers : null
  const has = key => bars.some(b => b[key] > 0)

  const totals = [
    `${formatRupees(total)} in total`,
    `${formatCount(bundles)} bundles`,
    customers != null ? `${formatCount(customers)} customers` : null,
  ].filter(Boolean).join(' · ')

  return (
    <Section
      title={month ? `Usage, ${formatMonth(month)}` : 'Usage, last 30 days'}
      icon={BarChart3}
      action={
        <div className="flex flex-wrap items-center gap-3">
          {!isLoading && !isError && <span className="text-xs text-muted-foreground">{totals}</span>}
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger size="sm" className="w-44 bg-white" aria-label="Show usage for">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={LAST_30}>Last 30 days</SelectItem>
              {months.map(m => (
                <SelectItem key={m.month} value={m.month}>{formatMonth(m.month)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      {isError ? (
        <ErrorBox>{error?.message || 'Couldn’t load the daily figures'}</ErrorBox>
      ) : isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : bars.length === 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">No days to show yet.</p>
      ) : (
        <>
          <ul className="flex h-40 items-end gap-[2px] sm:gap-1" aria-label="Amount per day">
            {bars.map(b => {
              const label = `${formatDay(b.date)}: ${formatCount(b.bundles)} bundles, ${formatRupees(b.amount)}`
                + (!client && (b.charged || b.shadow) ? ` (${b.charged} charged, ${b.shadow} shadow)` : '')
              return (
                <li key={b.date} title={label} aria-label={label} className="group flex h-full min-w-0 flex-1 flex-col justify-end">
                  <div
                    className="flex w-full flex-col-reverse overflow-hidden rounded-t-sm group-hover:opacity-80"
                    style={{ height: `${b.chargedPct + b.shadowPct + b.otherPct}%`, minHeight: b.amount > 0 ? 2 : 0 }}
                  >
                    {client ? (
                      <div style={{ flexGrow: 1, background: COLORS.charged }} />
                    ) : (
                      <>
                        <div style={{ flexGrow: b.chargedPct, background: COLORS.charged }} />
                        <div style={{ flexGrow: b.shadowPct, background: COLORS.shadow }} />
                        <div style={{ flexGrow: b.otherPct, background: COLORS.other }} />
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>{formatDay(bars[0].date)}</span>
            <span>{formatDay(bars[bars.length - 1].date)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            {!client && has('chargedPct') && <Legend color={COLORS.charged} label="Charged" />}
            {!client && has('shadowPct') && <Legend color={COLORS.shadow} label="Shadow (not charged)" />}
            {!client && has('otherPct') && <Legend color={COLORS.other} label="Pending / other" />}
            <span>Hover a bar for the date, bundles and amount. Pick a month above to see its total.</span>
          </div>
        </>
      )}
    </Section>
  )
}
