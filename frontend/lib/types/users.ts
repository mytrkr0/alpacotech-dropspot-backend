export interface User {
  id: string;
  email: string;
  name: string;
  surname: string;
  mobile: string;
  role: UserRole;
  userHashID: string;
  createdOn?: string;
  lastLogin?: string;
}

export enum UserRole {
  ADMIN = 'A',
  BASIC = 'B',
}

export interface UsersResponse {
  count: number;
  result: User[];
}

