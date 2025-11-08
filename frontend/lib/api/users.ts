import apiClient from './client';
import { User, UsersResponse } from '@/lib/types/users';

export const usersApi = {
  getUsers: async (params: {
    Search?: string;
    UserID?: string;
    Role?: string;
    Limit: number; // Required
    Skip?: number;
    SortFields?: string;
  }): Promise<UsersResponse> => {
    const response = await apiClient.get<UsersResponse>('/api/users', { params });
    return response.data;
  },

  getUser: async (id: string): Promise<User> => {
    const response = await apiClient.get<User>(`/api/users/${id}`);
    return response.data;
  },

  updateUser: async (id: string, data: {
    name?: string;
    surname?: string;
    mobile?: string;
    role?: 'admin' | 'basic';
  }): Promise<User> => {
    const response = await apiClient.put<User>(`/api/users/${id}`, data);
    return response.data;
  },

  deleteUser: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/users/${id}`);
  },
};

