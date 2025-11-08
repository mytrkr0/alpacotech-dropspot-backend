import HttpDatabaseRequest, { HttpDatabaseProjectRequest } from './HttpDatabaseRequest';

import HttpByIDRequest from './HttpByIDRequest';
import User from '../User';

export interface HttpUserGetRequest extends HttpByIDRequest {
  ID: string;
}

export interface HttpUserDeleteRequest extends HttpByIDRequest {
  ID: string;
}

// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface HttpUserCreateRequest extends User {
}

// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface HttpUserUpdateRequest extends User {
}

export interface HttpUsersGetRequest extends HttpDatabaseRequest {
  Search: string;
  UserID: string;
  Role: string;
  Status: string;
  ErrorType?: string;
}

export interface HttpUsersInErrorGetRequest extends HttpDatabaseRequest {
  Search: string;
  Role?: string;
  ErrorType?: string;
}

export interface HttpUserSitesGetRequest extends HttpDatabaseRequest {
  Search: string;
  UserID: string;
}

export interface HttpLoginRequest {
  email: string;
  password: string;
  acceptEula: boolean;
}

export interface HttpResetPasswordRequest {
  email: string;
  captcha: string;
  password: string;
  hash: string;
}
export interface HttpCheckEulaRequest {
  Email: string;
}
export interface HttpRegisterUserRequest extends HttpLoginRequest {
  name: string;
  surname: string;
  password: string;
  captcha: string;
  status: string;
  locale: string;
  mobile: string;
}

export interface HttpVerifyEmailRequest {
  Email: string;
  VerificationToken: string;
}

export interface HttpResendVerificationMailRequest {
  email: string;
  captcha: string;
}

export interface HttpEulaRequest {
  Language: string;
}