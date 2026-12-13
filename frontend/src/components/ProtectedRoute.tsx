import { Navigate } from "react-router-dom"
import { LoadingState } from "./ui/loading-state"
import { useAuth } from "../context/AuthContext"

interface ProtectedRouteProps {
  children: React.ReactNode
}

function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, loading } = useAuth()

  if (loading) return <LoadingState message="Restoring your session..." />
  if (!isAuthenticated) return <Navigate to="/login" replace />

  return <>{children}</>
}

export default ProtectedRoute