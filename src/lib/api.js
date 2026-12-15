const BASE_URL = import.meta.env.VITE_API_URL
const CLIENT_ID = 'kisna'

const withClientId = (params = new URLSearchParams()) => {
  params.set('client_id', CLIENT_ID)
  return params
}

// Shared by every call below: JSON requests via `api()` and the multipart
// media upload via `apiUpload()`, both funnel their fetch Response through
// this so the 401/403 redirect and error-shape handling stay in one place.
const handleApiResponse = async (res) => {
  if (res.status === 401 || res.status === 403) {
    const err = await res.json().catch(() => null)
    const detail = err?.detail
    // detail is a plain string for most 401s (bad password, missing API
    // key); the session-auth dependency sends {message, reason} so the
    // login page can tell "signed out elsewhere" apart from "never logged in".
    const message = (typeof detail === 'string' ? detail : detail?.message) || 'Unauthorized'
    const reason = typeof detail === 'object' ? detail?.reason : null

    if (window.location.pathname !== '/login') {
      if (reason === 'session_replaced') {
        try { sessionStorage.setItem('kisna_logout_reason', reason) } catch { /* ignore */ }
      }
      window.location.href = '/login'
    }
    throw new Error(message)
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    // Validation errors (422) arrive as a list of plain-English problems.
    const detail = Array.isArray(err.detail) ? err.detail.join('\n') : err.detail
    throw new Error(detail || 'Request failed')
  }
  if (res.status === 204) return null
  return res.json()
}

const api = async (url, method = 'GET', body = null) => {
  const options = {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  }
  if (body) options.body = JSON.stringify(body)

  const res = await fetch(`${BASE_URL}${url}`, options)
  return handleApiResponse(res)
}

// Multipart upload -- can't go through api(): that hardcodes JSON. Omit
// Content-Type entirely so the browser sets the multipart boundary itself.
const apiUpload = async (url, formData) => {
  const res = await fetch(`${BASE_URL}${url}`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  })
  return handleApiResponse(res)
}

// ---------------- SYSTEM ----------------
export const login = (data) => api('/system/auth/login', 'POST', data)
export const logout = () => api('/system/auth/logout', 'POST')
export const getMe = () => api('/system/auth/me')
export const changePassword = (data) => api('/system/auth/change-password', 'POST', data)
export const pingAPI = () => api('/system/ping')

// ---------------- DASHBOARD ----------------
export const getDashboardStats = ({ period, start_date, end_date } = {}) => {
  const q = withClientId()
  if (period && period !== 'all') q.set('period', period)
  if (start_date) q.set('start_date', start_date)
  if (end_date) q.set('end_date', end_date)
  return api(`/system/dashboard/stats?${q.toString()}`)
}

export const getDashboardRatings = () => {
  const q = withClientId()
  return api(`/system/dashboard/ratings?${q.toString()}`)
}

export const getUserGrowth = (period = 'month') => {
  const q = withClientId()
  q.set('period', period)
  return api(`/system/dashboard/users/growth?${q.toString()}`)
}

export const getStoreVisitGrowth = (period = 'month') => {
  const q = withClientId()
  q.set('period', period)
  return api(`/system/dashboard/store-visits/growth?${q.toString()}`)
}

export const getCallbackGrowth = (period = 'month') => {
  const q = withClientId()
  q.set('period', period)
  return api(`/system/dashboard/callbacks/growth?${q.toString()}`)
}

// ---------------- USERS ----------------
export const listUsers = (page = 1, limit = 20, agentRequested = false) => {
  const q = withClientId()
  q.set('page', String(page))
  q.set('limit', String(limit))
  if (agentRequested) q.set('agent_requested', 'true')
  return api(`/system/user?${q.toString()}`).then(res => ({
    users: res?.results ?? res?.users ?? [],
    total: res?.total ?? 0,
    page: res?.page,
    limit: res?.limit,
  }))
}

export const searchUsers = (query, limit = 20) => {
  const q = withClientId()
  q.set('q', query)
  q.set('limit', String(limit))
  return api(`/system/user/search?${q.toString()}`)
}

export const getUserByPhone = (phone) => {
  const q = withClientId()
  return api(`/system/user/${phone}?${q.toString()}`)
}

export const getChatHistory = (phone, { before, beforeId, limit = 50 } = {}) => {
  const q = withClientId()
  q.set('limit', String(limit))
  if (before != null) q.set('before', String(before))
  if (beforeId) q.set('before_id', beforeId)
  return api(`/system/chat-history/${phone}?${q.toString()}`)
}

export const getMessageTrace = (requestId) => {
  const q = withClientId()
  return api(`/system/message-trace/${requestId}?${q.toString()}`)
}

// ---------------- CONVERSATIONS ----------------
export const takeoverConversation = (phone, takenBy) =>
  api(`/system/conversation/${phone}/takeover`, 'POST', { taken_by: takenBy })

export const sendAgentMessage = (phone, message) =>
  api(`/system/conversation/${phone}/send`, 'POST', { message })

export const sendAgentMedia = (phone, file, caption) => {
  const q = withClientId()
  const form = new FormData()
  form.append('file', file)
  if (caption) form.append('caption', caption)
  return apiUpload(`/system/conversation/${phone}/send-media?${q.toString()}`, form)
}

export const releaseConversation = (phone) =>
  api(`/system/conversation/${phone}/release`, 'POST')

export const resolveAgentRequest = (phone) =>
  api(`/system/conversation/${phone}/resolve-agent`, 'POST')

// ---------------- DAMAGE / COMPLAINTS ----------------
export const listComplaints = (page = 1, limit = 20) => {
  const q = withClientId()
  q.set('page', String(page))
  q.set('limit', String(limit))
  return api(`/system/damage?${q.toString()}`)
}

export const getComplaintsByPhone = (phone) => {
  const q = withClientId()
  return api(`/system/damage/${phone}?${q.toString()}`)
}

// ---------------- CALLBACKS ----------------
export const listCallbacks = (page = 1, limit = 20, filters = {}) => {
  const q = withClientId()
  q.set('page', String(page))
  q.set('limit', String(limit))
  if (filters.status) q.set('status', filters.status)
  if (filters.request_type) q.set('request_type', filters.request_type)
  return api(`/system/callbacks?${q.toString()}`)
}

export const updateCallbackStatus = (requestId, status) => {
  const q = withClientId()
  return api(`/system/callbacks/${requestId}?${q.toString()}`, 'PATCH', { status })
}

// ---------------- STORE VISITS ----------------
const storeVisitQuery = (filters = {}) => {
  const q = withClientId()
  for (const key of ['status', 'store_id', 'state', 'city', 'date_from', 'date_to', 'q']) {
    if (filters[key]) q.set(key, filters[key])
  }
  return q
}

export const listStoreVisits = (page = 1, limit = 20, filters = {}) => {
  const q = storeVisitQuery(filters)
  q.set('page', String(page))
  q.set('limit', String(limit))
  return api(`/system/store-visits?${q.toString()}`)
}

export const updateStoreVisitStatus = (requestId, status) => {
  const q = withClientId()
  return api(`/system/store-visits/${requestId}?${q.toString()}`, 'PATCH', { status })
}

// Downloads (CSV, PDF) need the session cookie, so fetch + blob, not a plain link.
const downloadFile = async (url, filename) => {
  const res = await fetch(`${BASE_URL}${url}`, { credentials: 'include' })
  if (!res.ok) {
    await handleApiResponse(res)
    return
  }
  const blob = await res.blob()
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(href)
}

export const exportStoreVisitsCsv = (filters = {}) =>
  downloadFile(`/system/store-visits/export.csv?${storeVisitQuery(filters).toString()}`, 'store_visits.csv')

// ---------------- STORES ----------------
export const listStores = () => api('/system/stores')

// Only the dashboard-owned fields: bookable, open_time, close_time,
// weekly_off. Name / address / city / state / PIN / phone come from kisna.com.
export const updateStoreOverrides = (storeId, overrides) =>
  api(`/system/stores/${encodeURIComponent(storeId)}`, 'PATCH', overrides)

export const getStoreSync = () => api('/system/stores/sync')

// Admin only -- runs the same kisna.com sync as the 02:00 IST job.
export const runStoreSync = () => api('/system/stores/sync', 'POST')

export const exportStoresCsv = () => downloadFile('/system/stores/export.csv', 'stores.csv')

// A rejected file comes back as 422 {ok: false, errors: [{row, error}]} --
// returned as-is (not thrown) so the page can list every row error.
export const importStoresCsv = async (file) => {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${BASE_URL}/system/stores/import`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  if (res.status === 422) return res.json()
  return handleApiResponse(res)
}

// ---------------- QUICK REPLIES ----------------
// Saved messages an agent inserts into the chat composer. Errors come back as
// a plain-string 422 detail ("Title is required", "...already exists").
export const listQuickReplies = () => api(`/system/quick-replies?${withClientId().toString()}`)

export const createQuickReply = ({ title, body }) =>
  api(`/system/quick-replies?${withClientId().toString()}`, 'POST', { title, body })

export const updateQuickReply = (id, changes) =>
  api(`/system/quick-replies/${encodeURIComponent(id)}?${withClientId().toString()}`, 'PATCH', changes)

export const deleteQuickReply = (id) =>
  api(`/system/quick-replies/${encodeURIComponent(id)}?${withClientId().toString()}`, 'DELETE')

export const reorderQuickReplies = (ids) =>
  api(`/system/quick-replies/order?${withClientId().toString()}`, 'PUT', { ids })

// ---------------- SUPPORT HOURS ----------------
// Hours, holidays, closures, no-callback dates and the away message. The bot
// reads whatever is saved here within a few seconds.
export const getSupportSchedule = () => api(`/system/support-schedule?${withClientId().toString()}`)

export const saveSupportSchedule = (body) =>
  api(`/system/support-schedule?${withClientId().toString()}`, 'PUT', body)

// ---------------- DROP-OFF MESSAGE ----------------
export const getDropoffMessage = () => api(`/system/dropoff-message?${withClientId().toString()}`)

export const saveDropoffMessage = (body) =>
  api(`/system/dropoff-message?${withClientId().toString()}`, 'PUT', body)

// ---------------- WALLET ----------------
// Staff-only: the server answers 404 to anyone not allowed (see
// user.features.wallet from /system/auth/me). Money is a rupee string,
// times are epoch seconds.
const walletQuery = (params = {}) => {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') q.set(key, String(value))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const getWalletSummary = () => api('/system/wallet/summary')

// month ("2026-10"): every day of that month instead of the last `days` days.
export const getWalletDaily = (days = 30, month = null) =>
  api(`/system/wallet/daily${walletQuery(month ? { month } : { days })}`)

export const listWalletCustomers = ({ q = '', page = 1, limit = 20 } = {}) =>
  api(`/system/wallet/customers${walletQuery({ q, page, limit })}`)

export const exportWalletCustomersCsv = (q = '') =>
  downloadFile(`/system/wallet/customers.csv${walletQuery({ q })}`, 'wallet_customers.csv')

export const listWalletCharges = ({ status = '', phone = '', page = 1, limit = 20 } = {}) =>
  api(`/system/wallet/charges${walletQuery({ status, phone, page, limit })}`)

// Read-only estimate of what a backfill would charge; nothing is charged.
export const getBackfillEstimate = () => api('/system/wallet/backfill-estimate')

export const startBackfillEstimate = (since) =>
  api('/system/wallet/backfill-estimate', 'POST', { since })

// Returns the summary's `wallet` object, read fresh from the wallet service.
export const refreshWalletStatus = () => api('/system/wallet/refresh-status', 'POST')

// Returns {brought_forward, tried}.
export const retryWalletCharges = () => api('/system/wallet/retry', 'POST')

export const quoteTopup = (amountRupees) =>
  api('/system/wallet/topup/quote', 'POST', { amount_rupees: String(amountRupees) })

// {available: true, razorpay_order_id, razorpay_key_id, amount_paise, quote}
// or {available: false, reason}.
// proformaId: this top-up pays that proforma (its credit must be amountRupees).
export const createTopup = (amountRupees, proformaId = null) =>
  api('/system/wallet/topup', 'POST', {
    amount_rupees: String(amountRupees),
    ...(proformaId ? { proforma_id: proformaId } : {}),
  })

export const listWalletInvoices = () => api('/system/wallet/invoices')

// Proforma invoice: a quote the client's accounts team approves before paying a
// top-up. The wallet numbers it, stores the PDF and emails it; nothing is charged.
// {available: true, proforma_no, proforma_id, total_rupees, valid_until, emailed, quote}
// or {available: false, reason}.
// requestId: one per attempt, sent again on a retry (see ProformaCard).
export const createProforma = (amountRupees, requestId) =>
  api('/system/wallet/proformas', 'POST', { amount_rupees: String(amountRupees), request_id: requestId })

export const listProformas = () => api('/system/wallet/proformas')

// Clara admins: the client's bank transfer for this proforma arrived.
// body: {reference, received_on: 'YYYY-MM-DD', amount_received_rupees}
// -> {recorded, already_recorded, proforma_no, invoice_no, balance_rupees, status} | {recorded: false, reason}
export const recordBankPayment = (proformaId, body) =>
  api(`/system/wallet/proformas/${encodeURIComponent(proformaId)}/bank-payment`, 'POST', body)

export const downloadProformaPdf = (proformaId) =>
  downloadFile(`/system/wallet/proformas/${encodeURIComponent(proformaId)}/pdf`, `${proformaId}.pdf`)
