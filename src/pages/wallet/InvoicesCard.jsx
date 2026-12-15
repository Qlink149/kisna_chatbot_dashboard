import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { listWalletInvoices } from '@/lib/api'
import { formatDateIST, formatIST, formatRupees, isoToEpoch } from '@/lib/wallet'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorBox, Section, Th } from './parts'

// Each invoice is for the full amount paid: wallet credit + payment gateway
// charges + 18% GST (e.g. Rs 100 + Rs 2.60 + Rs 18.47 = Rs 121.07). Older
// invoices covered only the credit + GST; for those, Paid also shows the gateway
// charges added at checkout. The backend fills wallet_credit_rupees /
// paid_rupees / gateway_charges_rupees for both kinds.
// client: no internal storage path.
export function InvoicesCard({ client = false, bank = false }) {
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['wallet', 'invoices'], queryFn: listWalletInvoices })
  // Newest first by date (numbers restart every financial year), then by number.
  const rows = data?.available
    ? [...(data.rows || [])].sort((a, b) =>
        (isoToEpoch(b.invoice_date) || 0) - (isoToEpoch(a.invoice_date) || 0)
        || String(b.invoice_no).localeCompare(String(a.invoice_no)))
    : []

  let body
  if (isError) body = <ErrorBox>{error?.message || 'Couldn’t load invoices'}</ErrorBox>
  else if (isLoading) body = <Skeleton className="h-16 w-full" />
  else if (!data?.available) body = <p className="text-xs text-muted-foreground">Invoices appear here once the wallet service provides them.</p>
  else if (!rows.length) body = <p className="text-xs text-muted-foreground">No invoices yet. Each top-up creates one and emails it to you.</p>
  else body = (
    <>
      <div className="-mx-4 overflow-x-auto">
        <table className="dashboard-table w-full text-sm">
          <thead>
            <tr className="border-b bg-[rgb(var(--mist-rgb)/0.6)]">
              <Th>Invoice no.</Th><Th>Date</Th><Th right>Wallet credit</Th><Th right>Gateway charges</Th><Th right>GST</Th>
              <Th right>Invoice total</Th><Th>Payment ref.</Th><Th>Emailed</Th>{!client && <Th>PDF file</Th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {rows.map(r => {
              const emailed = isoToEpoch(r.emailed_at)
              const total = Number(r.total_rupees || 0)
              const paid = Number(r.paid_rupees ?? r.total_rupees ?? 0)
              return (
                <tr key={r.invoice_no}>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                    <div>{r.invoice_no}</div>
                    {r.proforma_no && <div className="text-[11px] text-muted-foreground">Against {r.proforma_no}</div>}
                  </td>
                  <td className="px-4 py-3 cell-muted whitespace-nowrap text-xs">{formatDateIST(r.invoice_date)}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatRupees(r.wallet_credit_rupees ?? r.taxable_rupees)}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatRupees(r.gateway_charges_rupees ?? 0)}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatRupees(r.gst_rupees)}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap font-medium">
                    <div>{formatRupees(r.total_rupees)}</div>
                    {Math.abs(paid - total) >= 0.005 && (
                      <div className="text-[11px] font-normal text-muted-foreground">Paid {formatRupees(paid)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">{r.payment_reference || r.payment_id || '—'}</td>
                  <td className="px-4 py-3 cell-muted whitespace-nowrap text-xs">{emailed ? formatIST(emailed) : 'Not emailed'}</td>
                  {!client && <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{r.pdf_location || '—'}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        {bank
          ? 'Each invoice is for the amount paid: wallet credit + 18% GST = invoice total. Bank transfers show their bank reference (UTR); earlier online top-ups also include gateway charges and their Razorpay reference.'
          : 'Each invoice is for the amount paid: wallet credit + gateway charges + 18% GST on both = invoice total. The payment reference is the one on your Razorpay receipt and bank statement.'}
      </p>
    </>
  )

  return <Section title="Invoices" icon={FileText}>{body}</Section>
}
