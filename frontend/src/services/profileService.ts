import api from './api';

export interface ProfileResponse {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  expiryNotifications: boolean;
  emailNotifications: boolean;
  recipeSuggestions: boolean;
  profileImage: string | null;
}

export interface ProfileUpdateRequest {
  name: string;
  phone: string;
}

export interface PreferenceUpdateRequest {
  expiryNotifications?: boolean;
  emailNotifications?: boolean;
  recipeSuggestions?: boolean;
}

export interface PasswordUpdateRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const profileService = {
  async getProfile(): Promise<ProfileResponse> {
    const response = await api.get<ProfileResponse>('/profile');
    return response.data;
  },

  async updateProfile(request: ProfileUpdateRequest): Promise<ProfileResponse> {
    const response = await api.put<ProfileResponse>('/profile', request);
    return response.data;
  },

  async updatePreference(request: PreferenceUpdateRequest): Promise<ProfileResponse> {
    const response = await api.put<ProfileResponse>('/profile/preferences', request);
    return response.data;
  },

  async updatePassword(request: PasswordUpdateRequest): Promise<void> {
    await api.put('/profile/password', request);
  },

  async updatePhoto(profileImage: string): Promise<ProfileResponse> {
    const response = await api.post<ProfileResponse>('/profile/photo', { profileImage });
    return response.data;
  },
};