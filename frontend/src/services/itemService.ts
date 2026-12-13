import api from './api';
import { Item } from '../types';

export const itemService = {
  async createItem(item: Item): Promise<Item> {
    const response = await api.post<Item>('/items', item);
    return response.data;
  },

  async getItemById(id: number): Promise<Item> {
    const response = await api.get<Item>(`/items/${id}`);
    return response.data;
  },

  async getItemsByUserId(userId: number): Promise<Item[]> {
    const response = await api.get<Item[]>(`/items/user/${userId}`);
    return response.data;
  },

  async getActiveItems(userId: number): Promise<Item[]> {
    const response = await api.get<Item[]>(`/items/user/${userId}/active`);
    return response.data;
  },

  async getExpiringItems(userId: number, days: number): Promise<Item[]> {
    const response = await api.get<Item[]>(`/items/user/${userId}/expiring/${days}`);
    return response.data;
  },

  async getExpiredItems(userId: number): Promise<Item[]> {
    const response = await api.get<Item[]>(`/items/user/${userId}/expired`);
    return response.data;
  },

  async updateItem(id: number, item: Item): Promise<Item> {
    const response = await api.put<Item>(`/items/${id}`, item);
    return response.data;
  },

  async deleteItem(id: number): Promise<void> {
    await api.delete(`/items/${id}`);
  },

  async markAsConsumed(id: number): Promise<Item> {
    const response = await api.patch<Item>(`/items/${id}/consume`);
    return response.data;
  },

  async markAsWasted(id: number): Promise<Item> {
    const response = await api.patch<Item>(`/items/${id}/waste`);
    return response.data;
  },
};
