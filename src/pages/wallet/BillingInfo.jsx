import { Info } from 'lucide-react'
import { formatDateIST, formatRupeesShort } from '@/lib/wallet'

// How billing works, in plain words for the client. Price and bundle size come
// from the server (summary.bundle_price_rupees / bundle_size), so this never
// disagrees with what is charged.
export function BillingInfo({ summary }) {
  const size = Number(summary.bundle_size) || 20
  const price = formatRupeesShort(summary.bundle_price_rupees)
  const startedAt = summary.backfill?.applied ? summary.backfill.applied_at : null
  return (
    <section className="executive-card mb-4 p-4" aria-labelledby="billing-info-title">
      <h2 id="billing-info-title" className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Info className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> How billing works
      </h2>
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        <li>
          Each customer conversation is billed in <span className="font-medium text-foreground">bundles of {size} messages for {price}</span>.
          Messages from the customer and from the assistant both count; a new bundle starts when the previous {size} are used.
        </li>
        <li>Free: messages while your team has taken over a chat, and emoji reactions.</li>
        <li>
          When the balance reaches ₹0, the assistant stops replying to customers who start a new bundle, until you top up.
          Conversations with messages left in their bundle carry on.
        </li>
        {startedAt && <li>Billing started on {formatDateIST(startedAt)}. Usage from 1 Sep up to that day was charged once, on that day.</li>}
      </ul>
    </section>
  )
}
