import { Camera, Barcode, Mic } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import AddItemForm from "../components/AddItemForm"

function AddGrocery() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">Add Grocery</h1>
        <p className="text-green-600">Add new items to your pantry</p>
      </div>

      {/* Quick Add Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-green-200 hover:border-green-400 cursor-pointer transition-colors">
          <CardContent className="pt-6 flex flex-col items-center text-center">
            <Barcode className="w-12 h-12 text-green-600 mb-4" />
            <h3 className="font-semibold text-green-900 mb-2">Scan Barcode</h3>
            <p className="text-sm text-green-600">Scan product barcode for quick entry</p>
          </CardContent>
        </Card>

        <Card className="border-green-200 hover:border-green-400 cursor-pointer transition-colors">
          <CardContent className="pt-6 flex flex-col items-center text-center">
            <Camera className="w-12 h-12 text-green-600 mb-4" />
            <h3 className="font-semibold text-green-900 mb-2">Scan Receipt</h3>
            <p className="text-sm text-green-600">Upload receipt to add multiple items</p>
          </CardContent>
        </Card>

        <Card className="border-green-200 hover:border-green-400 cursor-pointer transition-colors">
          <CardContent className="pt-6 flex flex-col items-center text-center">
            <Mic className="w-12 h-12 text-green-600 mb-4" />
            <h3 className="font-semibold text-green-900 mb-2">Voice Input</h3>
            <p className="text-sm text-green-600">Speak to add items quickly</p>
          </CardContent>
        </Card>
      </div>

      <AddItemForm alwaysOpen />
    </div>
  )
}

export default AddGrocery
