import { UserRole } from "./users";

export interface SignInRequest {
  email: string;
  password: string;
  acceptEula: boolean; // EULA acceptance (required)
}

export interface SignUpRequest {
  email: string;
  password: string;
  name: string;
  surname: string;
  mobile: string;
  locale?: string;
  captcha: string; // reCAPTCHA token (required)
  acceptEula: boolean; // EULA acceptance (required)
}

export interface AuthResponse {
  token: string;
}

export interface UserToken {
  id: string;
  email: string;
  name: string;
  surname: string;
  role: UserRole;
  userHashID: string;
}

export interface EulaResponse {
  timestamp: string;
  language: string;
  version: number;
  text: string;
  hash: string;
}

export interface EulaCheckResponse {
  eulaAccepted: boolean;
}

