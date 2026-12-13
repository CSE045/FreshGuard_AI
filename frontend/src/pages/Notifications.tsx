import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Bell, CalendarX, Check, Clock, Package, ShieldAlert } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useAuth } from "@/context/AuthContext"
import { notificationService } from "@/services/notificationService"
import { Notification } from "@/types"

type Filter = "all" | "unread" | "read"
type NotificationStyle = { icon: typeof Bell; card: string; iconColor: string; label: string }

const notificationStyles: Record<string, NotificationStyle> = {
  EXPIRED: { icon: AlertTriangle, card: "border-red-200 bg-red-50", iconColor: "text-red-600", label: "Expired" },
  EXPIRING_TODAY: { icon: CalendarX, card: "border-orange-200 bg-orange-50", iconColor: "text-orange-600", label: "Expiring Today" },
  EXPIRING_SOON: { icon: Clock, card: "border-yellow-200 bg-yellow-50", iconColor: "text-yellow-700", label: "Expiring Soon" },
  LOW_STOCK: { icon: Package, card: "border-blue-200 bg-blue-50", iconColor: "text-blue-600", label: "Low Stock" },
}

const defaultStyle: NotificationStyle = {
  icon: ShieldAlert,
  card: "border-green-200 bg-green-50",
  iconColor: "text-green-700",
  label: "Notification",
}

const formatDateTime = (value: string) => value ? new Date(value).toLocaleString() : "Unknown date"

function Notifications() {
  const { user, loading: authLoading } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [filter, setFilter] = useState<Filter>("all")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [markingReadId, setMarkingReadId] = useState<number | null>(null)

  const loadNotifications = async () => {
    console.log("Notification user:", user?.id)
    if (authLoading) return
    if (!user?.id) {
      setNotifications([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError("")
      const data = await notificationService.getNotifications(user.id)
      console.log("Notification data:", data)
      setNotifications(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error("Notification load error:", err)
      setError("Failed to load notifications. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadNotifications()
  }, [user?.id, authLoading])

  const unreadCount = notifications.filter(notification => !notification.isRead).length
  const visibleNotifications = useMemo(() => notifications
    .filter(notification => filter === "all" || (filter === "unread" ? !notification.isRead : notification.isRead))
    .slice()
    .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()), [notifications, filter])

  const markAsRead = async (notification: Notification) => {
    if (notification.isRead || markingReadId === notification.id) return

    try {
      setMarkingReadId(notification.id)
      setError("")
      const updated = await notificationService.markAsRead(notification.id)
      setNotifications(current => current.map(item => item.id === notification.id ? updated : item))
      window.dispatchEvent(new Event("freshguard:notifications-updated"))
    } catch (err) {
      console.error("Failed to mark notification as read:", err)
      setError("Failed to mark notification as read. Please try again.")
    } finally {
      setMarkingReadId(null)
    }
  }

  const filterButton = (value: Filter, label: string) => (
    <Button
      key={value}
      type="button"
      size="sm"
      variant={filter === value ? "default" : "outline"}
      onClick={() => setFilter(value)}
    >
      {label}
    </Button>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-2 text-3xl font-bold text-green-900">Notifications</h1>
        <p className="text-green-600">Stay updated about your pantry and grocery items.</p>
      </div>

      {!authLoading && !user?.id ? (
        <div className="rounded border border-yellow-300 bg-yellow-50 p-3 text-yellow-800">Please log in to view your notifications.</div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadNotifications()} />
      ) : loading ? (
        <LoadingState message="Loading notifications..." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card className="border-green-200">
              <CardHeader className="pb-3"><CardDescription>Total Notifications</CardDescription></CardHeader>
              <CardContent><p className="text-3xl font-bold text-green-900">{notifications.length}</p></CardContent>
            </Card>
            <Card className="border-green-200">
              <CardHeader className="pb-3"><CardDescription>Unread Notifications</CardDescription></CardHeader>
              <CardContent><p className="text-3xl font-bold text-green-900">{unreadCount}</p></CardContent>
            </Card>
          </div>

          <Card className="border-green-200">
            <CardHeader>
              <CardTitle className="text-green-900">Notification List</CardTitle>
              <CardDescription className="text-green-600">Filter your pantry and grocery alerts.</CardDescription>
              <div className="flex flex-wrap gap-2 pt-2">{filterButton("all", "All")}{filterButton("unread", "Unread")}{filterButton("read", "Read")}</div>
            </CardHeader>
            <CardContent className="space-y-4">
              {visibleNotifications.length === 0 ? (
                <EmptyState icon="success" title="No notifications yet" description="You're all caught up. We'll notify you when something needs your attention." />
              ) : visibleNotifications.map(notification => {
                const style = notificationStyles[notification.notificationType] ?? defaultStyle
                const Icon = style.icon
                return (
                  <div key={notification.id} className={`flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-start ${style.card} ${notification.isRead ? "opacity-70" : ""}`}>
                    <div className="flex items-start gap-3 sm:flex-1">
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/70">
                        <Icon className={`h-5 w-5 ${style.iconColor}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-green-900">{notification.title}</p>
                          <span className="rounded-full bg-white/70 px-2 py-1 text-xs text-green-800">{style.label}</span>
                          <span className={`rounded-full px-2 py-1 text-xs ${notification.isRead ? "bg-gray-100 text-gray-700" : "bg-green-100 text-green-800"}`}>
                            {notification.isRead ? "Read" : "Unread"}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-green-700">{notification.message}</p>
                        {notification.itemName && <p className="mt-2 text-sm font-medium text-green-900">Item: {notification.itemName}</p>}
                        <p className="mt-1 text-xs text-green-600">{formatDateTime(notification.createdAt)}</p>
                      </div>
                    </div>
                    {!notification.isRead && (
                      <Button type="button" size="sm" variant="outline" onClick={() => void markAsRead(notification)} disabled={markingReadId === notification.id}>
                        <Check className="mr-2 h-4 w-4" />
                        {markingReadId === notification.id ? "Marking..." : "Mark Read"}
                      </Button>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

export default Notifications