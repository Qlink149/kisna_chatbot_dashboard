import { CalendarDays, CalendarRange, Clock, Sigma, TrendingUp } from 'lucide-react'
import { formatCount, formatDate, formatDateIST, formatRupees, relativeTime, runwayText, unconfirmedCount } from '@/lib/wallet'

function Card({ icon, label, value, lines }) {
  const Icon = icon
  return (
    <div className="executive-card p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="h-4 w-4" aria-hidden="true" /> {label}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
        {lines.filter(Boolean).map(l => <p key={l}>{l}</p>)}
      </div>
    </div>
  )
}

// messages is null when the server has no exact count; then it is left out.
// Every figure counts a bundle on the day it really opened: after go-live, the
// usage from 1 Sep billed at go-live sits in its own days and months.
const periodLines = (p, shadow) => [
  [
    `${formatCount(p?.bundles)} bundle${Number(p?.bundles) === 1 ? '' : 's'}`,
    p?.customers != null ? `${formatCount(p.customers)} customer${p.customers === 1 ? '' : 's'}` : null,
    p?.messages != null ? `${formatCount(p.messages)} messages` : null,
  ].filter(Boolean).join(' · '),
  shadow ? 'What would be charged (shadow)' : null,
]

// client: Today, This month, Total and Avg daily spend (the Unconfirmed card is
// internal ledger plumbing).
export function StatCards({ summary, client = false }) {
  // The client never sees shadow wording (the server doesn't even send them the mode).
  const shadow = !client && summary.mode === 'shadow'
  const unconfirmed = unconfirmedCount(summary.by_status)
  const oldest = summary.oldest_pending_at
  // The usage from 1 Sep up to go-live, billed once at go-live, is part of the
  // total; one line says so, which explains the drop in the balance that day.
  const opening = summary.backfill?.applied ? summary.backfill : null
  const total = summary.total
  const cols = client ? 'xl:grid-cols-4' : 'xl:grid-cols-5'
  return (
    <div className={`mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 ${cols}`}>
      <Card icon={CalendarDays} label="Today" value={formatRupees(summary.today?.amount_rupees)} lines={periodLines(summary.today, shadow)} />
      <Card icon={CalendarRange} label="This month" value={formatRupees(summary.month?.amount_rupees)} lines={periodLines(summary.month, shadow)} />
      <Card
        icon={Sigma}
        label={total?.since ? `Total since ${formatDate(total.since)}` : 'Total'}
        value={formatRupees(total?.amount_rupees)}
        lines={[
          ...periodLines(total, shadow),
          opening
            ? `Includes ${formatRupees(opening.amount_rupees)} for usage before billing started on ${formatDateIST(opening.applied_at)}, charged once`
            : null,
        ]}
      />
      {!client && <Card
        icon={Clock}
        label="Unconfirmed"
        value={formatRupees(summary.owed_unconfirmed_rupees)}
        lines={[
          `${formatCount(unconfirmed)} charge${unconfirmed === 1 ? '' : 's'} pending or stuck`,
          oldest ? `Oldest one queued ${relativeTime(oldest)}` : 'Nothing waiting',
        ]}
      />}
      <Card
        icon={TrendingUp}
        label="Avg daily spend"
        value={formatRupees(summary.avg_daily_spend_rupees)}
        lines={[client ? 'Last 7 days' : 'Last 7 days, backfill not included', runwayText(summary.runway_days)]}
      />
    </div>
  )
}
