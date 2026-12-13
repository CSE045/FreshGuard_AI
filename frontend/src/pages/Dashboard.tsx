import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AlertTriangle, BarChart3, CheckCircle, Clock, Leaf, LucideIcon, Package, Plus, Recycle, Trash2, Utensils } from "lucide-react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { analyticsService } from "@/services/analyticsService"
import { AnalyticsResponse } from "@/types"

const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString()

const statusLabel = (status: string) => ({
  EXPIRED: "Expired",
  EXPIRING_TODAY: "Expires today",
  EXPIRING_SOON: "Expiring soon",
  FRESH: "Fresh",
  CONSUMED: "Consumed",
  WASTED: "Wasted",
}[status] || status)

const statusClass = (status: string) => ({
  EXPIRED: "bg-red-100 text-red-800",
  EXPIRING_TODAY: "bg-orange-100 text-orange-800",
  EXPIRING_SOON: "bg-yellow-100 text-yellow-800",
  FRESH: "bg-green-100 text-green-800",
  CONSUMED: "bg-blue-100 text-blue-800",
  WASTED: "bg-gray-100 text-gray-800",
}[status] || "bg-gray-100 text-gray-800")

function Dashboard() {
  const navigate = useNavigate()
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true)
        setError(false)
        setAnalytics(await analyticsService.getAnalytics())
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [])

  if (loading) return <p className="text-green-600">Loading dashboard...</p>
  if (error || !analytics) return <p className="rounded border border-red-300 bg-red-50 p-3 text-red-700">Unable to load dashboard data. Please try again.</p>

  if (analytics.totalItemsAdded === 0) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="mb-2 text-3xl font-bold text-green-900">Dashboard</h1>
          <p className="text-green-600">Welcome back! Here's an overview of your pantry.</p>
        </div>
        <Card className="border-green-200">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <Package className="h-12 w-12 text-green-600" />
            <p className="text-lg text-green-800">Your pantry is empty.</p>
            <Button onClick={() => navigate("/add-grocery")} className="bg-green-600 hover:bg-green-700">
              <Plus className="mr-2 h-4 w-4" />Add Grocery
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const expiringSoon = analytics.expiringToday + analytics.expiringWithin3Days
  const summaryCards = [
    { title: "Total Items", value: analytics.totalItemsAdded, note: "All pantry records", icon: Package, color: "text-green-900" },
    { title: "Expiring Soon", value: expiringSoon, note: "Today or within 3 days", icon: Clock, color: "text-yellow-600" },
    { title: "Expired", value: analytics.expiredItems, note: "Needs attention", icon: AlertTriangle, color: "text-red-600" },
    { title: "Wasted Items", value: analytics.wastedItems, note: "Recorded as wasted", icon: Trash2, color: "text-gray-700" },
  ]
  const statusCards: { label: string; value: number; color: string; icon: LucideIcon }[] = [
    { label: "Active", value: analytics.activeItems, color: "text-green-700", icon: CheckCircle },
    { label: "Consumed", value: analytics.consumedItems, color: "text-blue-700", icon: Utensils },
    { label: "Wasted", value: analytics.wastedItems, color: "text-gray-700", icon: Trash2 },
    { label: "Expired", value: analytics.expiredItems, color: "text-red-700", icon: AlertTriangle },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-2 text-3xl font-bold text-green-900">Dashboard</h1>
        <p className="text-green-600">Welcome back! Here's an overview of your pantry.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map(({ title, value, note, icon: Icon, color }) => (
          <Card key={title} className="border-green-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-green-900">{title}</CardTitle>
              <Icon className={`h-5 w-5 ${color}`} />
            </CardHeader>
            <CardContent><div className={`text-3xl font-bold ${color}`}>{value}</div><p className="mt-1 text-xs text-green-600">{note}</p></CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-green-200">
        <CardHeader><CardTitle className="text-green-900">Quick Actions</CardTitle><CardDescription className="text-green-600">Common tasks to manage your pantry</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Button onClick={() => navigate("/add-grocery")} className="flex h-auto flex-col items-center bg-green-600 py-6 hover:bg-green-700"><Plus className="mb-2 h-6 w-6" /><span>Add Grocery</span></Button>
          <Button onClick={() => navigate("/pantry")} variant="outline" className="flex h-auto flex-col items-center border-green-600 py-6 text-green-600 hover:bg-green-50"><Package className="mb-2 h-6 w-6" /><span>View Pantry</span></Button>
          <Button onClick={() => navigate("/expiring-soon")} variant="outline" className="flex h-auto flex-col items-center border-green-600 py-6 text-green-600 hover:bg-green-50"><Clock className="mb-2 h-6 w-6" /><span>Check Expiry</span></Button>
        </CardContent>
      </Card>

      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">Expiry Alert</CardTitle>
          <CardDescription className="text-green-600">Current expiry information from your active pantry items</CardDescription>
        </CardHeader>
        <CardContent>
          {expiringSoon > 0 ? (
            <Button onClick={() => navigate("/expiring-soon")} variant="outline" className="w-full justify-between border-yellow-600 bg-yellow-50 text-yellow-800 hover:bg-yellow-100">
              <span>{expiringSoon} item{expiringSoon === 1 ? " is" : "s are"} expiring soon.</span><Clock className="h-5 w-5" />
            </Button>
          ) : <p className="rounded border border-green-200 bg-green-50 p-4 text-green-800">No items are expiring soon.</p>}
        </CardContent>
      </Card>

      <Card className="border-green-200">
        <CardHeader><CardTitle className="text-green-900">Current Pantry Status</CardTitle><CardDescription className="text-green-600">Items grouped by their current database status</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {statusCards.map(({ label, value, color, icon: StatusIcon }) => (
            <div key={label} className="rounded border border-green-100 p-4"><StatusIcon className={`mb-2 h-5 w-5 ${color}`} /><p className="text-sm text-green-600">{label}</p><p className={`text-2xl font-bold ${color}`}>{value}</p></div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-green-200">
        <CardHeader><CardTitle className="text-green-900">Recent Grocery Items</CardTitle><CardDescription className="text-green-600">Your most recently added pantry records</CardDescription></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {analytics.recentItems.map(item => (
              <div key={item.id} className="flex flex-col gap-2 rounded border border-green-100 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-medium text-green-900">{item.name}</p><p className="text-sm text-green-600">{item.quantity} · {item.category || "Other"} · Expires {formatDate(item.expiryDate)}</p></div>
                <span className={`w-fit rounded-full px-2 py-1 text-xs font-semibold ${statusClass(item.status)}`}>{statusLabel(item.status)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DistributionCard title="Pantry Status Distribution" icon={<BarChart3 className="mr-2 h-5 w-5" />} data={analytics.statusDistribution} />
        <DistributionCard title="Category Distribution" icon={<Recycle className="mr-2 h-5 w-5" />} data={analytics.categoryDistribution} />
      </div>

      <Card className="border-green-200 bg-gradient-to-r from-green-50 to-white">
        <CardHeader><CardTitle className="flex items-center text-green-900"><Leaf className="mr-2 h-5 w-5" />Tips to Reduce Food Waste</CardTitle></CardHeader>
        <CardContent><div className="grid grid-cols-1 gap-4 md:grid-cols-2"><Tip number="1" text="Check your pantry before shopping to avoid duplicates" /><Tip number="2" text="Use items with earlier expiry dates first (FIFO)" /><Tip number="3" text="Store items properly to extend shelf life" /><Tip number="4" text="Plan meals around what you already have" /></div></CardContent>
      </Card>
    </div>
  )
}

function DistributionCard({ title, icon, data }: { title: string; icon: React.ReactNode; data: { label: string; value: number }[] }) {
  return <Card className="border-green-200"><CardHeader><CardTitle className="flex items-center text-green-900">{icon}{title}</CardTitle><CardDescription className="text-green-600">Current records from your pantry</CardDescription></CardHeader><CardContent>{data.length > 0 ? <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" /><XAxis dataKey="label" tick={{ fill: "#166534", fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fill: "#166534", fontSize: 12 }} /><Tooltip /><Bar dataKey="value" name="Items" fill="#16a34a" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="py-12 text-center text-green-600">No data yet</p>}</CardContent></Card>
}

function Tip({ number, text }: { number: string; text: string }) {
  return <div className="flex items-start space-x-3"><div className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-green-200"><span className="text-xs font-bold text-green-800">{number}</span></div><p className="text-sm text-green-700">{text}</p></div>
}

export default Dashboard
