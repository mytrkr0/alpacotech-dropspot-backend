import { AuthorizationActions } from './Authorization';
import CreatedUpdatedProps from './CreatedUpdatedProps';


// Drop (id, title, description, start_at, claim_start_at, max_claims)
export default interface Drop extends CreatedUpdatedProps, AuthorizationActions {
  id?: string;
  title: string;
  description?: string;
  startAt: Date;
  claimStartAt: Date;
  maxClaims: number;
  status: DropStatus;
}

export enum DropStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export interface WaitList {
  id: string;
  timestamp: Date;
  userID: string;
  dropID?: string;
  priorityScore: number;
}

export interface ClaimData {
  id: string;
  waitListID: string;
  timestamp: Date;
  userID: string;
  dropID: string;
  claimCode: string;
  priorityScore: number;
}
