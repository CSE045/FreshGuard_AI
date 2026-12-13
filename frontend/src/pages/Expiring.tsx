import { useEffect, useState } from "react"
import { Clock, AlertTriangle, CheckCircle, CalendarX, Edit, Save, X } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/AuthContext"
import { itemService } from "@/services/itemService"
import { Item } from "@/types"

type ExpiryStatus = 'EXPIRED' | 'EXPIRING_TODAY' | 'EXPIRING_SOON' | 'FRESH'

const getStatus = (item: Item): ExpiryStatus => {
  if (item.expiryStatus) return item.expiryStatus
  const days = item.daysRemaining ?? 0
  if (days < 0) return 'EXPIRED'
  if (days === 0) return 'EXPIRING_TODAY'
  if (days <= 3) return 'EXPIRING_SOON'
  return 'FRESH'
}

const getDaysText = (item: Item) => {
  const status = getStatus(item)
  if (status === 'EXPIRED') {
    const days = Math.abs(item.daysRemaining ?? 0)
    return `Expired ${days} day${days === 1 ? '' : 's'} ago`
  }
  if (status === 'EXPIRING_TODAY') return 'Expires today'
  const days = item.daysRemaining ?? 0
  return `${days} day${days === 1 ? '' : 's'} remaining`
}

const formatDate = (date?: string) => {
  if (!date) return 'N/A'
  return new Date(`${date}T00:00:00`).toLocaleDateString()
}

function Expiring() {
  const { user } = useAuth()
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editExpiryDate, setEditExpiryDate] = useState('')

  const loadItems = async () => {
    if (!user?.id) return

    try {
      setLoading(true)
      const active = await itemService.getActiveItems(user.id)
      setItems(active)
    } catch (err) {
      setError('Failed to load expiry information. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadItems()
  }, [user])

  const markAsConsumed = async (item: Item) => {
    if (!item.id) return

    try {
      await itemService.markAsConsumed(item.id)
      setItems(current => current.filter(currentItem => currentItem.id !== item.id))
    } catch (err) {
      setError('Failed to mark item as used. Please try again.')
    }
  }

  const startEditingExpiry = (item: Item) => {
    setEditingId(item.id ?? null)
    setEditExpiryDate(item.expiryDate)
    setError('')
  }

  const cancelEditingExpiry = () => {
    setEditingId(null)
    setEditExpiryDate('')
  }

  const saveExpiryDate = async (item: Item) => {
    if (!item.id || !editExpiryDate) return

    try {
      const updatedItem = await itemService.updateItem(item.id, {
        ...item,
        expiryDate: editExpiryDate,
        expirySource: 'USER_ENTERED',
      })
      setItems(current => current.map(currentItem => currentItem.id === item.id ? updatedItem : currentItem))
      cancelEditingExpiry()
    } catch (err) {
      setError('Failed to update expiry date. Please try again.')
    }
  }

  const grouped: Record<ExpiryStatus, Item[]> = {
    EXPIRED: [],
    EXPIRING_TODAY: [],
    EXPIRING_SOON: [],
    FRESH: [],
  }
  items.forEach(item => {
    grouped[getStatus(item)].push(item)
  })

  const renderItem = (item: Item, accent: 'red' | 'orange' | 'yellow' | 'green') => {
    const border = {
      red: 'border-red-200 bg-red-50',
      orange: 'border-orange-200 bg-orange-50',
      yellow: 'border-yellow-200 bg-yellow-50',
      green: 'border-green-200 bg-green-50',
    }[accent]
    const titleColor = {
      red: 'text-red-900',
      orange: 'text-orange-900',
      yellow: 'text-yellow-900',
      green: 'text-green-900',
    }[accent]
    const subColor = {
      red: 'text-red-700',
      orange: 'text-orange-700',
      yellow: 'text-yellow-700',
      green: 'text-green-700',
    }[accent]

    return (
      <div key={item.id} className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${border}`}>
        <div className="min-w-0">
          <p className={`font-medium ${titleColor}`}>{item.name}</p>
          <p className={`text-sm ${subColor}`}>
            Qty: {item.quantity} {item.unit || ''} · Expiry: {formatDate(item.expiryDate)} · {getDaysText(item)}
          </p>
          {item.expirySource === 'ESTIMATED' && (
            <p className="text-xs text-amber-700">Estimated expiry — please verify the actual date on the product.</p>
          )}
          {editingId === item.id && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="date"
                value={editExpiryDate}
                onChange={(event) => setEditExpiryDate(event.target.value)}
                className="rounded border border-gray-300 px-2 py-1 text-sm"
              />
              <button
                onClick={() => saveExpiryDate(item)}
                className="text-green-600 hover:text-green-900"
                title="Save expiry date"
              >
                <Save className="w-5 h-5" />
              </button>
              <button
                onClick={cancelEditingExpiry}
                className="text-gray-500 hover:text-gray-900"
                title="Cancel editing"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {editingId !== item.id && (
            <Button size="sm" variant="outline" onClick={() => startEditingExpiry(item)}>
              <Edit className="w-4 h-4 mr-1" />
              Edit Expiry
            </Button>
          )}
          <Button size="sm" onClick={() => markAsConsumed(item)}>Mark Used</Button>
        </div>
      </div>
    )
  }

  const summaryCards = [
    { key: 'EXPIRED' as ExpiryStatus, title: 'Expired', desc: 'Past expiry date', icon: AlertTriangle, color: 'red' },
    { key: 'EXPIRING_TODAY' as ExpiryStatus, title: 'Expiring Today', desc: 'Use today', icon: CalendarX, color: 'orange' },
    { key: 'EXPIRING_SOON' as ExpiryStatus, title: 'Expiring Soon', desc: 'Within 3 days', icon: Clock, color: 'yellow' },
    { key: 'FRESH' as ExpiryStatus, title: 'Fresh', desc: 'More than 3 days', icon: CheckCircle, color: 'green' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">Expiring Items</h1>
        <p className="text-green-600">Items grouped by how soon they expire</p>
      </div>

      {error && <div className="rounded border border-red-300 bg-red-50 p-3 text-red-700">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map(card => {
          const Icon = card.icon
          const count = grouped[card.key].length
          const styles = {
            red: 'border-red-200 bg-red-50 text-red-900',
            orange: 'border-orange-200 bg-orange-50 text-orange-900',
            yellow: 'border-yellow-200 bg-yellow-50 text-yellow-900',
            green: 'border-green-200 bg-green-50 text-green-900',
          }[card.color]
          return (
            <Card key={card.key} className={styles}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center text-base">
                  <Icon className="w-5 h-5 mr-2" />
                  {card.title}
                </CardTitle>
                <CardDescription>{card.desc}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{loading ? '...' : count}</div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {loading ? (
        <p className="text-green-600">Loading expiry information...</p>
      ) : items.length === 0 ? (
        <p className="text-green-600">No active items in your pantry.</p>
      ) : (
        <div className="space-y-6">
          {grouped.EXPIRED.length > 0 && (
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-red-900">Expired</CardTitle>
                <CardDescription className="text-red-600">Review these items before using them</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {grouped.EXPIRED.map(item => renderItem(item, 'red'))}
              </CardContent>
            </Card>
          )}

          {grouped.EXPIRING_TODAY.length > 0 && (
            <Card className="border-orange-200">
              <CardHeader>
                <CardTitle className="text-orange-900">Expiring Today</CardTitle>
                <CardDescription className="text-orange-600">Use these items today</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {grouped.EXPIRING_TODAY.map(item => renderItem(item, 'orange'))}
              </CardContent>
            </Card>
          )}

          {grouped.EXPIRING_SOON.length > 0 && (
            <Card className="border-yellow-200">
              <CardHeader>
                <CardTitle className="text-yellow-900">Expiring Soon</CardTitle>
                <CardDescription className="text-yellow-700">Within the next 3 days</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {grouped.EXPIRING_SOON.map(item => renderItem(item, 'yellow'))}
              </CardContent>
            </Card>
          )}

          {grouped.FRESH.length > 0 && (
            <Card className="border-green-200">
              <CardHeader>
                <CardTitle className="text-green-900">Fresh</CardTitle>
                <CardDescription className="text-green-600">More than 3 days remaining</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {grouped.FRESH.map(item => renderItem(item, 'green'))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

export default Expiring