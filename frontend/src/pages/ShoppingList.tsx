import { FormEvent, useEffect, useState } from "react"
import { Check, Edit3, Plus, ShoppingCart, Trash2, X } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/AuthContext"
import { shoppingListService } from "@/services/shoppingListService"
import { ShoppingListItem, ShoppingListItemRequest, ShoppingSuggestion } from "@/types"

const emptyForm: ShoppingListItemRequest = {
  itemName: "",
  category: "",
  quantity: 1,
  unit: "",
}

function ShoppingList() {
  const { user } = useAuth()
  const [items, setItems] = useState<ShoppingListItem[]>([])
  const [suggestions, setSuggestions] = useState<ShoppingSuggestion[]>([])
  const [form, setForm] = useState<ShoppingListItemRequest>(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const loadData = async () => {
    if (!user?.id) {
      setItems([])
      setSuggestions([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError("")
      const [shoppingItems, smartSuggestions] = await Promise.all([
        shoppingListService.getItems(),
        shoppingListService.getSuggestions(),
      ])
      setItems(shoppingItems)
      setSuggestions(smartSuggestions)
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load your shopping list. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [user?.id])

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.itemName.trim() || form.quantity < 1 || saving) return

    try {
      setSaving(true)
      setError("")
      if (editingId === null) {
        await shoppingListService.createItem({ ...form, itemName: form.itemName.trim() })
        setSuccess("Item added to your shopping list.")
      } else {
        await shoppingListService.updateItem(editingId, { ...form, itemName: form.itemName.trim() })
        setSuccess("Shopping item updated.")
      }
      resetForm()
      await loadData()
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to save shopping item. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const startEditing = (item: ShoppingListItem) => {
    setEditingId(item.id)
    setForm({
      itemName: item.itemName,
      category: item.category || "",
      quantity: item.quantity,
      unit: item.unit || "",
    })
    setSuccess("")
    setError("")
  }

  const handleDelete = async (id: number) => {
    try {
      setError("")
      await shoppingListService.deleteItem(id)
      setItems(current => current.filter(item => item.id !== id))
      setSuccess("Shopping item deleted.")
      const refreshedSuggestions = await shoppingListService.getSuggestions()
      setSuggestions(refreshedSuggestions)
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to delete shopping item. Please try again.")
    }
  }

  const handlePurchasedChange = async (item: ShoppingListItem) => {
    try {
      const updated = await shoppingListService.setPurchased(item.id, !item.purchased)
      setItems(current => current.map(currentItem => currentItem.id === updated.id ? updated : currentItem))
      setSuccess(updated.purchased ? "Item marked as purchased." : "Item marked as unpurchased.")
      setError("")
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to update purchase status. Please try again.")
    }
  }

  const addSuggestion = async (suggestion: ShoppingSuggestion) => {
    try {
      await shoppingListService.createItem({
        itemName: suggestion.itemName,
        category: suggestion.category || "",
        quantity: suggestion.quantity,
        unit: suggestion.unit || "",
      })
      setSuccess(`${suggestion.itemName} added to your shopping list.`)
      await loadData()
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to add suggestion. Please try again.")
    }
  }

  const pendingCount = items.filter(item => !item.purchased).length
  const purchasedCount = items.filter(item => item.purchased).length

  if (loading) {
    return <div className="py-12 text-center text-green-600">Loading shopping list...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="mb-2 text-3xl font-bold text-green-900">Shopping List</h1>
          <p className="text-green-600">Plan your grocery shopping efficiently</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="border-green-200"><CardContent className="p-4"><p className="text-sm text-green-600">Total items</p><p className="text-2xl font-bold text-green-900">{items.length}</p></CardContent></Card>
        <Card className="border-green-200"><CardContent className="p-4"><p className="text-sm text-green-600">To buy</p><p className="text-2xl font-bold text-green-900">{pendingCount}</p></CardContent></Card>
        <Card className="border-green-200"><CardContent className="p-4"><p className="text-sm text-green-600">Purchased</p><p className="text-2xl font-bold text-green-900">{purchasedCount}</p></CardContent></Card>
      </div>

      {error && <div className="rounded border border-red-300 bg-red-50 p-3 text-red-700" role="alert">{error}</div>}
      {success && <div className="rounded border border-green-300 bg-green-50 p-3 text-green-700" role="status">{success}</div>}

      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">{editingId === null ? "Add Item" : "Edit Item"}</CardTitle>
          <CardDescription className="text-green-600">Keep quantities and categories ready for your next shop.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-5">
            <Input aria-label="Item name" placeholder="Item name" value={form.itemName} onChange={event => setForm({ ...form, itemName: event.target.value })} required />
            <Input aria-label="Category" placeholder="Category" value={form.category} onChange={event => setForm({ ...form, category: event.target.value })} />
            <Input aria-label="Quantity" type="number" min="1" value={form.quantity} onChange={event => setForm({ ...form, quantity: Number(event.target.value) || 1 })} required />
            <Input aria-label="Unit" placeholder="Unit" value={form.unit} onChange={event => setForm({ ...form, unit: event.target.value })} />
            <div className="flex gap-2">
              <Button type="submit" disabled={saving} className="flex-1 bg-green-600 hover:bg-green-700"><Plus className="mr-2 h-4 w-4" />{saving ? "Saving..." : editingId === null ? "Add Item" : "Save"}</Button>
              {editingId !== null && <Button type="button" variant="outline" onClick={resetForm} aria-label="Cancel edit"><X className="h-4 w-4" /></Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">Your Shopping List</CardTitle>
          <CardDescription className="text-green-600">{pendingCount} item{pendingCount === 1 ? "" : "s"} to buy</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <div className="py-8 text-center text-green-600"><ShoppingCart className="mx-auto mb-3 h-8 w-8 text-green-300" />Your shopping list is empty.</div>
          ) : items.map(item => (
            <div key={item.id} className={`flex flex-col gap-3 rounded-lg p-3 sm:flex-row sm:items-center sm:justify-between ${item.purchased ? "bg-gray-50" : "bg-green-50"}`}>
              <label className="flex min-w-0 items-center gap-3">
                <input type="checkbox" checked={item.purchased} onChange={() => void handlePurchasedChange(item)} className="rounded border-green-300 text-green-600 focus:ring-green-500" aria-label={`Mark ${item.itemName} as purchased`} />
                <span className={item.purchased ? "text-gray-500 line-through" : "text-green-900"}>{item.itemName} ({item.quantity}{item.unit ? ` ${item.unit}` : ""})</span>
                {item.category && <span className="text-xs text-green-600">{item.category}</span>}
              </label>
              <div className="flex gap-2 self-end sm:self-auto">
                <Button size="sm" variant="ghost" onClick={() => startEditing(item)} className="text-green-600" aria-label={`Edit ${item.itemName}`}><Edit3 className="h-4 w-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => void handleDelete(item.id)} className="text-red-600" aria-label={`Delete ${item.itemName}`}><Trash2 className="h-4 w-4" /></Button>
                {item.purchased && <Check className="mt-2 h-4 w-4 text-green-600" aria-label="Purchased" />}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-green-200 bg-gradient-to-r from-green-50 to-white">
        <CardHeader>
          <CardTitle className="text-green-900">Smart Suggestions</CardTitle>
          <CardDescription className="text-green-600">Based on consumed, low-stock, expired, or replenishment-needed pantry items.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {suggestions.length === 0 ? <p className="py-4 text-green-600">No replenishment suggestions right now.</p> : suggestions.map(suggestion => (
            <div key={suggestion.itemName} className="flex flex-col gap-2 rounded border border-green-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-medium text-green-900">{suggestion.itemName} ({suggestion.quantity}{suggestion.unit ? ` ${suggestion.unit}` : ""})</p><p className="text-sm text-green-600">{suggestion.reason}</p></div>
              <Button size="sm" variant="ghost" onClick={() => void addSuggestion(suggestion)} className="self-start text-green-600 sm:self-auto">Add to List</Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

export default ShoppingList
