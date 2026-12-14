// Recording a client's bank transfer against a proforma (Clara admins only).
// The same rules as the server (routes/system_sub_routes/wallet.py), so most
// mistakes are caught before anything is sent.

export const BANK_PAYMENT_MAX_AGE_DAYS = 90

// Bank reference (UTR / NEFT / IMPS ref): 6-40 letters, digits, / or -.
const REFERENCE = /^[A-Za-z0-9][A-Za-z0-9/-]{5,39}$/

export function normalizeReference(raw) {
  return String(raw ?? '').trim().toUpperCase()
}

// Today's date in India, YYYY-MM-DD (the server checks dates in IST).
export function todayIST(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60_000)
  return ist.toISOString().slice(0, 10)
}

function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

export function bankPaymentProblem({ reference, receivedOn, amount }, today = todayIST()) {
  if (!REFERENCE.test(normalizeReference(reference))) {
    return 'Enter the bank reference (UTR) exactly as on the bank statement: 6 to 40 letters and digits.'
  }
  const date = String(receivedOn ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    return 'Enter the date the money reached the bank.'
  }
  const age = daysBetween(date, today)
  if (age < 0 || age > BANK_PAYMENT_MAX_AGE_DAYS) {
    return `The date must be today or within the last ${BANK_PAYMENT_MAX_AGE_DAYS} days.`
  }
  const text = String(amount ?? '').replace(/,/g, '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) <= 0 || Number(text) > 200000) {
    return 'Enter the amount received, e.g. 23600.'
  }
  return ''
}

// What the client was asked to pay vs what arrived: a shortfall is usually TDS.
export function shortfall(totalRupees, amount) {
  const total = Number(totalRupees)
  const got = Number(String(amount ?? '').replace(/,/g, ''))
  if (!Number.isFinite(total) || !Number.isFinite(got)) return 0
  return Math.round((total - got) * 100) / 100
}
