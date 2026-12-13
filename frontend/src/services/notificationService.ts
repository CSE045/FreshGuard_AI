import api from './api';
import { Notification } from '../types';

export const notificationService = {
  async getNotifications(userId: number): Promise<Notification[]> {
    const endpoint = `/notifications/user/${userId}`;
    console.log("Fetching notifications...", endpoint);
    const response = await api.get<Notification[]>(endpoint);
    console.log("Notification response:", response);
    console.log("Notification data:", response.data);
    return response.data;
  },

  async getUnreadNotifications(): Promise<Notification[]> {
    const response = await api.get<Notification[]>('/notifications/unread');
    return response.data;
  },

  async getUnreadCount(): Promise<number> {
    const response = await api.get<{ count: number }>('/notifications/unread/count');
    return response.data.count;
  },

  async markAsRead(id: number): Promise<Notification> {
    const response = await api.patch<Notification>(`/notifications/${id}/read`);
    return response.data;
  },

  async markAllAsRead(): Promise<void> {
    await api.patch('/notifications/read-all');
  },
};