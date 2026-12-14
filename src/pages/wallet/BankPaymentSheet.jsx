import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { recordBankPayment } from '@/lib/api'
import { bankPaymentProblem, normalizeReference, shortfall, todayIST } from '@/lib/bankPayment'
import { formatRupees } from '@/lib/wallet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'

// Clara admins only: the client's bank transfer for this proforma has reached our
// account. The wallet credits the proforma's wallet credit (never the amount
// received), marks it paid and emails the tax invoice. Sending the same
// reference again never credits twice.
export function BankPaymentSheet({ proforma, onOpenChange, onRecorded }) {
  const open = Boolean(proforma)
  const [form, setForm] = useState({ reference: '', receivedOn: todayIST(), amount: '' })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (proforma) {
      const total = Number(proforma.total_rupees)
      setForm({ reference: '', receivedOn: todayIST(), amount: Number.isFinite(total) ? String(total) : '' })
      setError(null)
    }
  }, [proforma])

  const set = key => e => { setForm(f => ({ ...f, [key]: e.target.value })); setError(null) }
  const short = proforma ? shortfall(proforma.total_rupees, form.amount) : 0

  async function submit(e) {
    e.preventDefault()
    if (saving) return
    const problem = bankPaymentProblem(form)
    if (problem) { setError(problem); return }
    setSaving(true)
    try {
      const res = await recordBankPayment(proforma.proforma_id, {
        reference: normalizeReference(form.reference),
        received_on: form.receivedOn,
        amount_received_rupees: String(form.amount).replace(/,/g, '').trim(),
      })
      if (!res?.recorded) { setError(res?.reason || 'The wallet service didn’t record it.'); return }
      const invoice = res.invoice_no ? ` Tax invoice ${res.invoice_no}` : ' The tax invoice is on its way'
      toast.success(res.already_recorded
        ? `${proforma.proforma_no} was already recorded with this reference.${invoice}.`
        : `${formatRupees(proforma.credit_rupees)} credited for ${proforma.proforma_no}.${invoice} emailed.`)
      onRecorded?.()
      onOpenChange(false)
    } catch (err) {
      setError(err.message || 'Couldn’t record the payment.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={next => { if (!saving) onOpenChange(next) }}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Mark paid by bank</SheetTitle>
          <SheetDescription>
            {proforma && <>
              Proforma <span className="font-mono">{proforma.proforma_no}</span>: total payable {formatRupees(proforma.total_rupees)}.
              Only after the money shows in Clara&rsquo;s bank account. The wallet is credited {formatRupees(proforma.credit_rupees)} and
              the tax invoice is emailed to the client.
            </>}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field id="bp-reference" label="Bank reference (UTR)" value={form.reference} onChange={set('reference')}
            autoComplete="off" placeholder="e.g. SBIN526123456789" />
          <Field id="bp-date" label="Date received" type="date" value={form.receivedOn} onChange={set('receivedOn')}
            max={todayIST()} />
          <Field id="bp-amount" label="Amount received (₹)" inputMode="decimal" value={form.amount} onChange={set('amount')} />
          {short > 0 && (
            <p className="text-xs text-amber-700">
              {formatRupees(short)} less than the proforma (TDS?). The wallet is still credited the full {formatRupees(proforma.credit_rupees)}.
            </p>
          )}
          {short < 0 && (
            <p className="text-xs text-amber-700">
              {formatRupees(-short)} more than the proforma. The wallet is credited only {formatRupees(proforma.credit_rupees)}.
            </p>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving}>{saving ? 'Recording…' : 'Record payment'}</Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function Field({ id, label, ...props }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <Input id={id} className="bg-white" {...props} />
    </div>
  )
}
