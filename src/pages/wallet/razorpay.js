// Loads Razorpay Checkout once per page load and reuses the same promise.
const SRC = 'https://checkout.razorpay.com/v1/checkout.js'
let loading = null

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SRC
    script.async = true
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay did not load')))
    script.onerror = () => {
      script.remove()
      loading = null
      reject(new Error('Could not load Razorpay. Check the connection and try again.'))
    }
    document.body.appendChild(script)
  })
  return loading
}

// Opens Checkout for an order the wallet created (createTopup's answer). The wallet
// credits the balance (and marks a paid proforma) when Razorpay confirms the
// payment, so the page updates a little after onPaid.
export async function openCheckout(order, { description, onPaid, onDismiss }) {
  const Razorpay = await loadRazorpay()
  new Razorpay({
    key: order.razorpay_key_id,
    order_id: order.razorpay_order_id,
    amount: order.amount_paise,
    currency: 'INR',
    name: 'Clara Wallet',
    description,
    handler: () => onPaid?.(),
    modal: { ondismiss: () => onDismiss?.() },
  }).open()
}
