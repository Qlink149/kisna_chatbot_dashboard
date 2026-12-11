import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()

  if (loading) return null
  if (!user) {
    return <Navigate to="/login" replace />
  }
  // The accounts-team login (role wallet_only) has the Wallet page and nothing else.
  if (user.features?.wallet_only === true && pathname !== '/wallet') {
    return <Navigate to="/wallet" replace />
  }
  return children
}
