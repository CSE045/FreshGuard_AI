import * as React from "react"
import { Package, AlertCircle, CheckCircle2 } from "lucide-react"

interface EmptyStateProps {
  icon?: "package" | "alert" | "success" | React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}

const EmptyState = ({ icon, title, description, action }: EmptyStateProps) => {
  const renderIcon = () => {
    if (icon === "package") return <Package className="w-16 h-16 text-green-300" />
    if (icon === "alert") return <AlertCircle className="w-16 h-16 text-yellow-300" />
    if (icon === "success") return <CheckCircle2 className="w-16 h-16 text-green-300" />
    return icon as React.ReactNode
  }

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="mb-4">{renderIcon()}</div>
      <h3 className="text-lg font-semibold text-green-950 mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-green-600 mb-6 max-w-md">{description}</p>
      )}
      {action && <div>{action}</div>}
    </div>
  )
}

export { EmptyState }
