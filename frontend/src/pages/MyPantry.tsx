import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { itemService } from '../services/itemService'
import { Item } from '../types'
import { Trash2, CheckCircle, AlertTriangle, Edit, Save, X } from 'lucide-react'

function MyPantry() {
  const { user } = useAuth()
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editExpiryDate, setEditExpiryDate] = useState('')

  const fetchItems = async () => {
    if (!user?.id) {
      setLoading(false)
      return
    }
    
    try {
      setLoading(true)
      const data = await itemService.getActiveItems(user.id)
      setItems(data)
    } catch (err: any) {
      setError('Failed to fetch items. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchItems()
  }, [user])

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this item?')) return
    
    try {
      await itemService.deleteItem(id)
      setItems(items.filter(item => item.id !== id))
    } catch (err: any) {
      setError('Failed to delete item. Please try again.')
    }
  }

  const handleMarkConsumed = async (id: number) => {
    try {
      await itemService.markAsConsumed(id)
      setItems(items.filter(item => item.id !== id))
    } catch (err: any) {
      setError('Failed to mark item as consumed. Please try again.')
    }
  }

  const handleMarkWasted = async (id: number) => {
    try {
      await itemService.markAsWasted(id)
      setItems(items.filter(item => item.id !== id))
    } catch (err: any) {
      setError('Failed to mark item as wasted. Please try again.')
    }
  }

  const getExpiryStatus = (item: Item) => {
    const daysRemaining = item.daysRemaining ?? Math.round((new Date(`${item.expiryDate}T00:00:00`).getTime() - new Date(`${new Date().toISOString().split('T')[0]}T00:00:00`).getTime()) / 86400000)
    const status = item.expiryStatus ?? (daysRemaining < 0 ? 'EXPIRED' : daysRemaining === 0 ? 'EXPIRING_TODAY' : daysRemaining <= 3 ? 'EXPIRING_SOON' : 'FRESH')
    const text = status === 'EXPIRED' ? 'Expired' : status === 'EXPIRING_TODAY' ? 'Expires today' : status === 'EXPIRING_SOON' ? `Expiring in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}` : `Fresh (${daysRemaining} days remaining)`
    return { status, color: status === 'EXPIRED' ? 'red' : status === 'FRESH' ? 'green' : 'yellow', text }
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
      setItems(items.map(currentItem => currentItem.id === item.id ? updatedItem : currentItem))
      cancelEditingExpiry()
    } catch (err: any) {
      setError('Failed to update expiry date. Please try again.')
    }
  }

  if (loading) {
    return (
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6">My Pantry</h2>
        <div className="flex justify-center items-center py-12">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Pantry</h2>
      
      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {items.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No items in your pantry yet. Visit Add Grocery to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Item
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Purchase Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Expiry Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Location
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {items.map((item) => {
                  const expiryStatus = getExpiryStatus(item)
                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{item.name}</div>
                        {item.brand && (
                          <div className="text-sm text-gray-500">{item.brand}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                          {item.category || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {item.quantity} {item.unit || ''}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(item.purchaseDate).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {editingId === item.id ? (
                          <input
                            type="date"
                            value={editExpiryDate}
                            onChange={(event) => setEditExpiryDate(event.target.value)}
                            className="rounded border border-gray-300 px-2 py-1"
                          />
                        ) : new Date(`${item.expiryDate}T00:00:00`).toLocaleDateString()}
                        {item.expirySource === 'ESTIMATED' && (
                          <div className="mt-1 max-w-xs text-xs text-amber-700">
                            Estimated expiry — please verify the actual date on the product.
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full ${
                          expiryStatus.color === 'red' ? 'bg-red-100 text-red-800' :
                          expiryStatus.color === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {expiryStatus.color === 'yellow' && <AlertTriangle className="w-3 h-3 mr-1" />}
                          {expiryStatus.text}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {item.location || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          {editingId === item.id ? (
                            <>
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
                            </>
                          ) : (
                            <button
                              onClick={() => startEditingExpiry(item)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Edit expiry date"
                            >
                              <Edit className="w-5 h-5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleMarkConsumed(item.id!)}
                            className="text-green-600 hover:text-green-900"
                            title="Mark as consumed"
                          >
                            <CheckCircle className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handleMarkWasted(item.id!)}
                            className="text-yellow-600 hover:text-yellow-900"
                            title="Mark as wasted"
                          >
                            <AlertTriangle className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id!)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default MyPantry
