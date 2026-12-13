import { Search, Filter, Plus } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
function Pantry() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-green-900 mb-2">My Pantry</h1>
          <p className="text-green-600">Manage all your pantry items</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 mr-2" />
          Add Item
        </Button>
      </div>

      {/* Search and Filter */}
      <Card className="border-green-200">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-green-400 w-4 h-4" />
              <Input
                placeholder="Search items..."
                className="pl-10 border-green-300"
              />
            </div>
            <Button variant="outline" className="border-green-600 text-green-600 hover:bg-green-50">
              <Filter className="w-4 h-4 mr-2" />
              Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Items Table */}
      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">All Items</CardTitle>
          <CardDescription className="text-green-600">
            24 items in your pantry
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-green-950">Item</TableHead>
                <TableHead className="text-green-950">Category</TableHead>
                <TableHead className="text-green-950">Quantity</TableHead>
                <TableHead className="text-green-950">Purchase Date</TableHead>
                <TableHead className="text-green-950">Expiry Date</TableHead>
                <TableHead className="text-green-950">Status</TableHead>
                <TableHead className="text-green-950">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium text-green-900">Milk</TableCell>
                <TableCell>Dairy</TableCell>
                <TableCell>2 L</TableCell>
                <TableCell>Jan 10, 2026</TableCell>
                <TableCell>Jan 18, 2026</TableCell>
                <TableCell>
                  <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs">
                    Expiring Soon
                  </span>
                </TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" className="text-green-600 hover:text-green-700">
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium text-green-900">Rice</TableCell>
                <TableCell>Grains</TableCell>
                <TableCell>5 kg</TableCell>
                <TableCell>Dec 20, 2025</TableCell>
                <TableCell>Jun 20, 2026</TableCell>
                <TableCell>
                  <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                    Fresh
                  </span>
                </TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" className="text-green-600 hover:text-green-700">
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

export default Pantry
