import apiClient from './client';
import { Drop, DropsResponse, WaitList, ClaimData, CreateDropRequest, UpdateDropRequest } from '@/lib/types/drops';

export const dropsApi = {
    getDrops: async (params: {
        Search?: string;
        DropID?: string;
        Status?: string;
        Limit: number; // Required
        Skip?: number;
        SortFields?: string;
    }): Promise<DropsResponse> => {
        const response = await apiClient.get<DropsResponse>('/api/drops', { params });
        return response.data;
    },

    getDrop: async (id: string): Promise<Drop> => {
        const response = await apiClient.get<Drop>(`/api/drops/${id}`);
        return response.data;
    },

    joinDrop: async (id: string): Promise<void> => {
        await apiClient.post(`/api/drops/${id}/join`);
    },

    leaveDrop: async (id: string): Promise<void> => {
        await apiClient.post(`/api/drops/${id}/leave`);
    },

    claimDrop: async (id: string): Promise<ClaimData> => {
        const response = await apiClient.post<ClaimData>(`/api/drops/${id}/claim`);
        return response.data;
    },

    getUserClaim: async (id: string): Promise<ClaimData> => {
        const response = await apiClient.get<ClaimData>(`/api/drops/${id}/claim/user`);
        return response.data;
    },

    getWaitList: async (id: string): Promise<{ count: number; result: WaitList[] }> => {
        const response = await apiClient.post(`/api/drops/${id}/waitlist`);
        return response.data;
    },

    // Admin functions
    createDrop: async (data: CreateDropRequest): Promise<Drop> => {
        const response = await apiClient.post<Drop>('/api/drops', data);
        return response.data;
    },

    updateDrop: async (id: string, data: UpdateDropRequest): Promise<Drop> => {
        const response = await apiClient.put<Drop>(`/api/drops/${id}`, data);
        return response.data;
    },

    deleteDrop: async (id: string): Promise<void> => {
        await apiClient.delete(`/api/drops/${id}`);
    },
};

