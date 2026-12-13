import api from './api'
import { ShoppingListItem, ShoppingListItemRequest, ShoppingSuggestion } from '../types'

export const shoppingListService = {
  async getItems(): Promise<ShoppingListItem[]> {
    const response = await api.get<ShoppingListItem[]>('/shopping-list')
    return response.data
  },

  async createItem(item: ShoppingListItemRequest): Promise<ShoppingListItem> {
    const response = await api.post<ShoppingListItem>('/shopping-list', item)
    return response.data
  },

  async updateItem(id: number, item: ShoppingListItemRequest): Promise<ShoppingListItem> {
    const response = await api.put<ShoppingListItem>(`/shopping-list/${id}`, item)
    return response.data
  },

  async deleteItem(id: number): Promise<void> {
    await api.delete(`/shopping-list/${id}`)
  },

  async setPurchased(id: number, purchased: boolean): Promise<ShoppingListItem> {
    const response = await api.patch<ShoppingListItem>(`/shopping-list/${id}/purchased`, null, {
      params: { purchased },
    })
    return response.data
  },

  async getSuggestions(): Promise<ShoppingSuggestion[]> {
    const response = await api.get<ShoppingSuggestion[]>('/shopping-list/suggestions')
    return response.data
  },
}
