export interface Drop {
  id: string;
  title: string;
  description?: string;
  startAt: string; // ISO date string
  claimStartAt: string; // ISO date string
  maxClaims: number;
  status: 'active' | 'completed' | 'cancelled';
  createdOn?: string;
  createdBy?: {
    id: string;
    name: string;
    surname: string;
  };
  canJoin?: boolean;
  canLeave?: boolean;
  canClaim?: boolean;
}

export interface DropsResponse {
  count: number;
  result: Drop[];
}

export interface WaitList {
  id: string;
  timestamp: string;
  userID: string;
  dropID?: string;
  priorityScore: number;
}

export interface ClaimData {
  id: string;
  waitListID: string;
  timestamp: string;
  userID: string;
  dropID: string;
  claimCode: string;
  priorityScore: number;
}

export interface CreateDropRequest {
  title: string;
  description?: string;
  startAt: string; // ISO date string
  claimStartAt: string; // ISO date string
  maxClaims: number;
}

export interface UpdateDropRequest {
  title?: string;
  description?: string;
  startAt?: string;
  claimStartAt?: string;
  maxClaims?: number;
  status?: 'active' | 'completed' | 'cancelled';
}

