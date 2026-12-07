import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { bundlesLeftText, formatIST, formatRupees, modeLabel, relativeTime, runwayText, walletStatusLabel } from '@/lib/wallet'
import { Pill } from './parts'

const MODE_TONE = { off: 'grey', shadow: 'blue', live: 'green' }
const STATUS_TONE = { ACTIVE: 'green', PAUSED: 'red' }

function Banner({ tone, children }) {
  const cls = tone === 'red'
    ? 'border-red-200 bg-red-50 text-red-700'
    : 'border-amber-200 bg-amber-50 text-amber-800'
  return <div className={`rounded-md border px-3 py-2 text-xs ${cls}`} role="alert">{children}</div>
}

// client: the client's own view. No billing-mode or test-number badges, no
// internal plumbing banners, and plain wording.
export function StatusStrip({ summary, onRefresh, refreshing, client = false }) {
  const wallet = summary.wallet || {}
  const livePhones = summary.live_phones || []
  const liveTest = summary.mode === 'shadow' && livePhones.length > 0
  const bundlesLeft = bundlesLeftText(wallet.balance_rupees, summary.bundle_price_rupees, summary.bundle_size)
  // After go-live the wallet can be below ₹0 while the bot keeps replying
  // (WALLET_PAUSE_GRACE_UNTIL). Not when the outage cap has stopped new bundles
  // (admins see that; the client is never sent it).
  const grace = wallet.status === 'PAUSED' && Boolean(summary.pause_grace_until) && !summary.outage_cap_reached
  const owed = Math.max(0, -(Number(wallet.balance_rupees) || 0))
  const graceEnd = grace ? formatIST(summary.pause_grace_until, { withYear: true }) : ''

  return (
    <div className="mb-4 space-y-2">
      <div className="executive-card-soft flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-xs">
        {!client && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Billing</span>
            <Pill tone={MODE_TONE[summary.mode]}>{modeLabel(summary.mode)}</Pill>
            {liveTest && (
              <Pill tone="green">
                Live for {livePhones.length} test number{livePhones.length === 1 ? '' : 's'} only
              </Pill>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">{client ? 'Balance' : 'Wallet'}</span>
          {grace
            ? <Pill tone="amber">Grace period</Pill>
            : <Pill tone={STATUS_TONE[wallet.status]}>{walletStatusLabel(wallet.status)}</Pill>}
          <span className="text-sm font-semibold tabular-nums">{formatRupees(wallet.balance_rupees)}</span>
          {bundlesLeft && !grace && <span className="text-muted-foreground">{bundlesLeft}</span>}
        </div>
        <span className="text-muted-foreground">
          Last updated {wallet.updated_at ? `${relativeTime(wallet.updated_at)} · ${formatIST(wallet.updated_at)}` : 'never'}
        </span>
        <Button size="sm" variant="outline" className="ml-auto h-8 text-xs" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> {refreshing ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      {grace && (
        <Banner tone="amber">
          {client
            ? `Your balance is ${owed > 0 ? `${formatRupees(owed)} below ₹0` : '₹0'}. The assistant keeps replying until ${graceEnd}. Please top up ${owed > 0 ? `more than ${formatRupees(owed)}` : 'before then'} so it doesn't pause after that.`
            : `Wallet ${owed > 0 ? `${formatRupees(owed)} below ₹0` : 'at ₹0'}, in the grace period until ${graceEnd}: the bot keeps replying and charges still go through. A top-up must exceed ${formatRupees(owed)} to resume; after the grace it pauses at ₹0.`}
        </Banner>
      )}
      {wallet.status === 'PAUSED' && !grace && (
        <Banner tone="red">
          {client
            ? 'Your balance has run out, so the assistant has paused new conversations. Top up below to resume.'
            : 'The wallet is paused. Live charges are not going through until it is active again.'}
        </Banner>
      )}
      {!client && summary.outage_cap_reached && (
        <Banner tone="red">New charges stopped: wallet not confirming.</Banner>
      )}
      {summary.low_balance && !grace && (
        <Banner tone="amber">
          Low balance: {formatRupees(wallet.balance_rupees)}. {runwayText(summary.runway_days)} at the current spend. Please top up.
        </Banner>
      )}
      {!client && wallet.unreachable_since && (
        <Banner tone="amber">
          The wallet service hasn’t answered since {formatIST(wallet.unreachable_since)} ({relativeTime(wallet.unreachable_since)}).
          The balance shown may be out of date.
        </Banner>
      )}
    </div>
  )
}
