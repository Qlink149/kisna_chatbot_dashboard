import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Download, Landmark, ReceiptText } from 'lucide-react'
import { createProforma, createTopup, downloadProformaPdf, listProformas, quoteTopup } from '@/lib/api'
import { formatIST, formatRupees, isoToEpoch, TOPUP_MAX, TOPUP_MIN, topupProblem } from '@/lib/wallet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorBox, Section, Th } from './parts'
import { openCheckout } from './razorpay'
import { BankPaymentSheet } from './BankPaymentSheet'
import { useDebouncedValue } from './useDebouncedValue'

// 8-64 letters, digits or dashes: what the backend accepts as a request id.
function newRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

// A proforma invoice is a quote the client's accounts team approves before paying
// a top-up. The wallet service numbers it (PW0001/SNB/26-27), stores the PDF and
// emails it from laksh@claraai.tech; nothing is charged. The amount follows the
// top-up's rules and its total is exactly what that top-up will charge.
//
// bank (WALLET_PAYMENT_MODE=bank): the client pays by bank transfer, so the total is
// the credit + 18% GST (no gateway charges) and there is no Pay button. A Clara admin
// (canRecordBank) records the transfer; the wallet then credits and emails the invoice.
export function ProformaCard({ onPaid, minRupees = TOPUP_MIN, bank = false, canRecordBank = false }) {
  const queryClient = useQueryClient()
  const [recording, setRecording] = useState(null)
  const [amount, setAmount] = useState('1000')
  const [notice, setNotice] = useState('')
  const [downloading, setDownloading] = useState('')
  const debounced = useDebouncedValue(amount.trim(), 300)
  const problem = topupProblem(debounced, minRupees)
  const typing = amount.trim() !== debounced

  // Same query (and cache) as the top-up card: the proforma quotes that top-up.
  const quote = useQuery({
    queryKey: ['wallet', 'topup-quote', debounced],
    queryFn: () => quoteTopup(debounced),
    enabled: !problem,
    staleTime: 60_000,
    retry: false,
  })
  const list = useQuery({ queryKey: ['wallet', 'proformas'], queryFn: listProformas })

  // One id per attempt, kept until a proforma is made: the wallet answers only after
  // emailing it, so a slow answer can fail here while it was in fact made. Trying
  // again with the same id returns that proforma instead of numbering a second one.
  const requestId = useRef('')
  const inFlight = useRef(false) // isPending only disables the button on the next render
  const create = useMutation({
    mutationFn: () => {
      requestId.current ||= newRequestId()
      return createProforma(debounced, requestId.current)
    },
    onSuccess: res => {
      if (!res?.available) {
        setNotice(res?.reason || 'Proforma invoices aren’t available right now.')
        return
      }
      requestId.current = ''
      setNotice('')
      const total = formatRupees(res.total_rupees)
      if (res.emailed) toast.success(`Proforma ${res.proforma_no} (${total}) emailed to your billing email.`)
      else toast(`Proforma ${res.proforma_no} (${total}) created, but we couldn’t email it. Download it below.`)
    },
    onError: e => toast.error(e.message || 'Could not create the proforma invoice'),
    onSettled: () => {
      inFlight.current = false
      queryClient.invalidateQueries({ queryKey: ['wallet', 'proformas'] })
    },
  })
  const generate = () => {
    if (inFlight.current) return
    inFlight.current = true
    create.mutate()
  }
  const changeAmount = value => {
    setAmount(value)
    setNotice('')
    requestId.current = '' // a different amount is a different proforma
  }

  // Paying a proforma: a top-up for exactly its credit, naming it, so the wallet
  // links the payment and puts the proforma number on the tax invoice.
  const [paying, setPaying] = useState('')
  const refreshSoon = () => {
    // The wallet marks it paid when Razorpay confirms, a few seconds after checkout.
    for (const ms of [0, 5000, 15000]) {
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['wallet', 'proformas'] }), ms)
    }
  }
  const pay = async row => {
    if (paying) return
    setPaying(row.proforma_id)
    try {
      const credit = String(row.credit_rupees).split('.')[0]
      const res = await createTopup(credit, row.proforma_id)
      if (!res?.available) {
        toast.error(res?.reason || 'Couldn’t start the payment.')
        refreshSoon()
        return
      }
      await openCheckout(res, {
        description: `KISNA wallet top-up, proforma ${row.proforma_no}`,
        onPaid: () => {
          toast.success(`Payment received for ${row.proforma_no}. The tax invoice is emailed in a minute.`)
          onPaid?.()
          refreshSoon()
        },
        onDismiss: () => toast('Payment cancelled. Nothing was charged.'),
      })
    } catch (e) {
      toast.error(e.message || 'Couldn’t start the payment')
    } finally {
      setPaying('')
    }
  }

  const download = async proformaId => {
    setDownloading(proformaId)
    try {
      await downloadProformaPdf(proformaId)
    } catch (e) {
      toast.error(e.message || 'Could not download the PDF')
    } finally {
      setDownloading('')
    }
  }

  const q = quote.data
  const ready = !problem && !typing && q && !quote.isFetching
  const rows = list.data?.available ? list.data.rows || [] : []

  let history
  if (list.isError) history = <ErrorBox>{list.error?.message || 'Couldn’t load proforma invoices'}</ErrorBox>
  else if (list.isLoading) history = <Skeleton className="h-16 w-full" />
  else if (!list.data?.available) history = <p className="text-xs text-muted-foreground">Proforma invoices appear here once the wallet service provides them.</p>
  else if (!rows.length) history = <p className="text-xs text-muted-foreground">No proforma invoices yet.</p>
  else history = (
    <div className="-mx-4 overflow-x-auto">
      <table className="dashboard-table w-full text-sm">
        <thead>
          <tr className="border-b bg-[rgb(var(--mist-rgb)/0.6)]">
            <Th>Proforma no.</Th><Th>Date</Th><Th right>Wallet credit</Th><Th right>Total payable</Th>
            <Th>Valid until</Th><Th>Emailed</Th><Th>PDF</Th><Th>Payment</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/50">
          {rows.map(r => {
            const emailed = isoToEpoch(r.emailed_at)
            return (
              <tr key={r.proforma_no}>
                <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{r.proforma_no}</td>
                <td className="px-4 py-3 cell-muted whitespace-nowrap text-xs">{formatIST(isoToEpoch(r.created_at), { withYear: true })}</td>
                <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatRupees(r.credit_rupees)}</td>
                <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap font-medium">{formatRupees(r.total_rupees)}</td>
                <td className="px-4 py-3 cell-muted whitespace-nowrap text-xs">
                  <div>{formatIST(isoToEpoch(r.valid_until), { withYear: true })}</div>
                  {!r.paid_at && isoToEpoch(r.valid_until) < Date.now() / 1000 && (
                    <div className="text-[11px] font-medium text-amber-700">Expired: amounts may have changed</div>
                  )}
                </td>
                <td className="px-4 py-3 cell-muted whitespace-nowrap text-xs">{emailed ? formatIST(emailed) : 'Not emailed'}</td>
                <td className="px-4 py-3">
                  <Button
                    type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs"
                    disabled={downloading === r.proforma_id}
                    onClick={() => download(r.proforma_id)}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {downloading === r.proforma_id ? 'Downloading…' : 'Download'}
                  </Button>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {r.paid_at ? (
                    <div className="text-xs">
                      <div className="font-medium text-emerald-700">
                        Paid{r.payment_mode === 'BANK' ? ' by bank' : ''} {formatIST(isoToEpoch(r.paid_at))}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.invoice_no ? `Tax invoice ${r.invoice_no}` : 'Tax invoice on its way'}
                      </div>
                    </div>
                  ) : r.payment_mode === 'BANK' ? (
                    canRecordBank ? (
                      <Button
                        type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs"
                        onClick={() => setRecording(r)}
                      >
                        <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark paid by bank
                      </Button>
                    ) : (
                      <div className="text-xs">
                        <div className="font-medium">Pay by bank transfer</div>
                        <div className="text-[11px] text-muted-foreground">Quote {r.proforma_no}</div>
                      </div>
                    )
                  ) : bank ? (
                    <span className="text-xs text-muted-foreground">Online payment is off</span>
                  ) : (
                    <Button
                      type="button" size="sm" className="h-7 text-xs"
                      disabled={Boolean(paying)}
                      onClick={() => pay(r)}
                    >
                      {paying === r.proforma_id ? 'Starting…' : `Pay ${formatRupees(r.total_rupees)}`}
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  return (
    <Section title="Proforma invoice" icon={ReceiptText}>
      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-xs font-medium" htmlFor="wallet-proforma-amount">Wallet credit (₹)</label>
          <Input
            id="wallet-proforma-amount"
            inputMode="decimal"
            value={amount}
            onChange={e => changeAmount(e.target.value)}
            aria-invalid={Boolean(problem && !typing)}
            className="max-w-48 bg-white"
          />
          <p className="text-xs text-muted-foreground">
            For your accounts team&rsquo;s approval before you top up. We email it to your billing email.
            From {formatRupees(minRupees).replace('.00', '')} to {formatRupees(TOPUP_MAX).replace('.00', '')}.
          </p>
          {problem && !typing && <p className="text-xs text-red-700">{problem}</p>}
        </div>

        <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
          {problem ? (
            <p className="text-xs text-muted-foreground">Enter an amount to see the proforma total.</p>
          ) : quote.isError ? (
            <p className="text-xs text-red-700">{quote.error?.message || 'Couldn’t get a quote'}</p>
          ) : !q || typing ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <div className="flex justify-between gap-3 text-sm font-semibold">
              <span>{bank ? 'Total payable (incl. 18% GST)' : 'Total payable (incl. GST and gateway charges)'}</span>
              <span className="tabular-nums">{formatRupees(q.total_rupees)}</span>
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            className="mt-2 w-full"
            disabled={!ready || create.isPending}
            onClick={generate}
          >
            {create.isPending ? 'Generating…' : 'Generate proforma invoice'}
          </Button>
          {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
          <p className="text-[11px] text-muted-foreground">
            {bank
              ? 'Not a tax invoice. Pay it by bank transfer (NEFT/RTGS/IMPS) to the account printed on it, quoting the proforma number. Your wallet is credited and the tax invoice emailed once we receive the payment.'
              : 'Not a tax invoice and nothing is charged. Once approved, click Pay on it below; the tax invoice is emailed on payment and names the proforma.'}
          </p>
        </div>
      </div>
      {history}
      {canRecordBank && (
        <BankPaymentSheet
          proforma={recording}
          onOpenChange={next => { if (!next) setRecording(null) }}
          onRecorded={() => { onPaid?.(); queryClient.invalidateQueries({ queryKey: ['wallet', 'proformas'] }) }}
        />
      )}
    </Section>
  )
}
