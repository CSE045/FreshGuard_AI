import { Loader2 } from "lucide-react"

interface LoadingStateProps {
  message?: string
}

const LoadingState = ({ message = "Loading..." }: LoadingStateProps) => {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <Loader2 className="w-8 h-8 text-green-600 animate-spin mb-4" />
      <p className="text-sm text-green-600">{message}</p>
    </div>
  )
}

export { LoadingState }
