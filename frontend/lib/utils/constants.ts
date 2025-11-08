export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8082/v1';

export const API_ENDPOINTS = {
  AUTH: {
    SIGNIN: '/auth/signin',
    SIGNUP: '/auth/signon',
    SIGNOUT: '/auth/signout',
    EULA: '/auth/eula',
    EULA_HTML: '/auth/eula/html',
    EULA_CHECK: '/auth/eula/check',
  },
  DROPS: {
    LIST: '/api/drops',
    GET: (id: string) => `/api/drops/${id}`,
    JOIN: (id: string) => `/api/drops/${id}/join`,
    LEAVE: (id: string) => `/api/drops/${id}/leave`,
    CLAIM: (id: string) => `/api/drops/${id}/claim`,
    CLAIM_USER: (id: string) => `/api/drops/${id}/claim/user`, // Get user's claim for a drop
    WAITLIST: (id: string) => `/api/drops/${id}/waitlist`,
  },
} as const;

