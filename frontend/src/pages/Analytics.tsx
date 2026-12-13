import { useEffect, useState } from "react"
import { AlertTriangle, BarChart3, CalendarClock, CircleDollarSign, Package, Recycle, Trash2, Utensils } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { analyticsService } from "@/services/analyticsService"
import { AnalyticsResponse } from "@/types"

const categoryColors = ["#15803d", "#16a34a", "#65a30d", "#ca8a04", "#64748b", "#0f766e"]

const formatCount = (value: number, hasData: boolean) => hasData ? value.toString() : "No data yet"

const formatMoney = (value: number | null) => {
  if (value === null) return "No data yet"
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "INR" }).format(value)
}

function Analytics() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const loadAnalytics = async () => {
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

    loadAnalytics()
  }, [])

  if (loading) return <p className="text-green-600">Loading analytics...</p>
  if (error || !analytics) return <p className="rounded border border-red-300 bg-red-50 p-3 text-red-700">Unable to load analytics. Please try again.</p>

  const hasData = analytics.totalItemsAdded > 0
  const hasWasteData = analytics.wastedItems > 0
  const summaryCards = [
    { title: "Total Items Added", value: formatCount(analytics.totalItemsAdded, hasData), icon: Package },
    { title: "Items Consumed", value: formatCount(analytics.consumedItems, hasData), icon: Utensils },
    { title: "Items Wasted", value: formatCount(analytics.wastedItems, hasData), icon: Trash2 },
    { title: "Food Waste %", value: analytics.wastePercentage === null ? "No data yet" : `${analytics.wastePercentage}%`, icon: Recycle },
    { title: "Estimated Money Saved", value: formatMoney(analytics.estimatedMoneySaved), icon: CircleDollarSign },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-2 text-3xl font-bold text-green-900">Analytics</h1>
        <p className="text-green-600">Track your food usage, waste, expiry behavior, and savings</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map(({ title, value, icon: Icon }) => (
          <Card key={title} className="border-green-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-green-900">{title}</CardTitle>
              <Icon className="h-5 w-5 text-green-600" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-green-900">{value}</div></CardContent>
          </Card>
        ))}
      </div>

      {!hasData && <div className="rounded border border-green-200 bg-green-50 p-4 text-green-800">No analytics data yet. Add and manage groceries to see your pantry insights.</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center text-green-900"><BarChart3 className="mr-2 h-5 w-5" />Pantry Usage Overview</CardTitle>
            <CardDescription>Current totals from your pantry records</CardDescription>
          </CardHeader>
          <CardContent>
            {hasData ? <ChartContainer><BarChart data={analytics.usageOverview}><ChartGrid /><ChartXAxis /><ChartYAxis /><Tooltip /><Bar dataKey="value" name="Items" fill="#16a34a" radius={[4, 4, 0, 0]} /></BarChart></ChartContainer> : <p className="py-16 text-center text-green-600">No data yet</p>}
          </CardContent>
        </Card>

        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center text-green-900"><CalendarClock className="mr-2 h-5 w-5" />Expiry Insights</CardTitle>
            <CardDescription>Active items grouped by the existing expiry rules</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["Expired", analytics.expiredItems, "text-red-700"],
              ["Today", analytics.expiringToday, "text-orange-700"],
              ["Within 3 days", analytics.expiringWithin3Days, "text-yellow-700"],
              ["Within 7 days", analytics.expiringWithin7Days, "text-green-700"],
            ].map(([label, value, color]) => (
              <div key={label} className="rounded border border-green-100 p-3"><p className="text-xs text-green-600">{label}</p><p className={`mt-1 text-2xl font-bold ${color}`}>{formatCount(value as number, hasData)}</p></div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center text-green-900"><Recycle className="mr-2 h-5 w-5" />Food Waste Trend</CardTitle>
            <CardDescription>Recorded waste events by month</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.wasteTrend.length > 0 ? <ChartContainer><BarChart data={analytics.wasteTrend}><ChartGrid /><ChartXAxis /><ChartYAxis /><Tooltip /><Bar dataKey="value" name="Wasted items" fill="#dc2626" radius={[4, 4, 0, 0]} /></BarChart></ChartContainer> : <p className="py-16 text-center text-green-600">No waste history yet</p>}
          </CardContent>
        </Card>

        <Card className="border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center text-green-900"><AlertTriangle className="mr-2 h-5 w-5" />Category-wise Waste</CardTitle>
            <CardDescription>Wasted items grouped by their recorded category</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.categoryWaste.length > 0 ? <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={analytics.categoryWaste} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} label>{analytics.categoryWaste.map((entry, index) => <Cell key={entry.label} fill={categoryColors[index % categoryColors.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div> : <p className="py-16 text-center text-green-600">No waste data yet</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="border-green-200">
        <CardHeader><CardTitle className="flex items-center text-green-900"><CircleDollarSign className="mr-2 h-5 w-5" />Savings and Waste Insight</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 text-sm text-green-800 sm:grid-cols-2">
          <p>{analytics.estimatedMoneySaved === null ? "Savings cannot be calculated yet because priced consumed items need recorded history." : `${formatMoney(analytics.estimatedMoneySaved)} worth of groceries were consumed before expiry.`}</p>
          <p>{hasWasteData ? `${analytics.wastedItems} item${analytics.wastedItems === 1 ? "" : "s"} currently recorded as wasted.` : "No wasted items recorded yet."}</p>
          <p>{hasData ? `${analytics.activeItems} active item${analytics.activeItems === 1 ? "" : "s"} currently remain in your pantry.` : "No active pantry items yet."}</p>
        </CardContent>
      </Card>
    </div>
  )
}

function ChartContainer({ children }: { children: React.ReactElement }) {
  return <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
}

function ChartGrid() { return <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" /> }
function ChartXAxis() { return <XAxis dataKey="label" tick={{ fill: "#166534", fontSize: 12 }} /> }
function ChartYAxis() { return <YAxis allowDecimals={false} tick={{ fill: "#166534", fontSize: 12 }} /> }

export default Analytics
