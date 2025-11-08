import { ServerType } from "mongodb";
import { ServerAction } from "./Server";
import User from "./User";
import UserToken from "./UserToken";
import { AuthorizationActions } from "./Authorization";


export interface Log extends AuthorizationActions {
  id?: string;
  level?: LogLevel;
  source?: ServerType;
  host?: string;
  module: string;
  method: string;
  timestamp?: Date;
  action: ServerAction;
  message: string;
  user?: User | UserToken | string;
  actionOnUser?: User | UserToken | string;
  hasDetailedMessages?: boolean;
  detailedMessages?: any;
}

export enum LogLevel {
  DEBUG = 'D',
  INFO = 'I',
  WARNING = 'W',
  ERROR = 'E',
  NONE = 'NONE',
  DEFAULT = 'DEFAULT',
}
