import apiClient from './client';
import { SignInRequest, SignUpRequest, AuthResponse, EulaResponse, EulaCheckResponse } from '@/lib/types/auth';

export const authApi = {
    signIn: async (data: SignInRequest): Promise<AuthResponse> => {
        const response = await apiClient.post<AuthResponse>(
            '/auth/signin',
            data
        );
        return response.data;
    },

    signUp: async (data: SignUpRequest): Promise<void> => {
        await apiClient.post('/auth/signon', data);
    },

    signOut: async (): Promise<void> => {
        await apiClient.get('/auth/signout');
    },

    getEula: async (language: string = 'tr'): Promise<EulaResponse> => {
        const response = await apiClient.get<EulaResponse>('/auth/eula', {
            params: { Language: language }
        });
        return response.data;
    },

    getEulaHtml: async (language: string = 'tr'): Promise<string> => {
        const response = await apiClient.get<string>('/auth/eula/html', {
            params: { Language: language },
            responseType: 'text'
        });
        return response.data;
    },

    checkEula: async (email: string): Promise<EulaCheckResponse> => {
        const response = await apiClient.get<EulaCheckResponse>('/auth/eula/check', {
            params: { Email: email }
        });
        return response.data;
    },
};

