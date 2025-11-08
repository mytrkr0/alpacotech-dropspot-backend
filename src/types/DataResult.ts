import { AuthorizationDefinitionFieldMetadata } from "./Authorization";
import { Log } from "./Log";
import { SettingDB } from "./Setting";
import User from "./User";


export interface DeletedResult {
  acknowledged?: boolean;
  deletedCount?: number;
}

export interface DataResult<T> {
  count: number;
  result: T[];
  projectFields?: string[];
  metadata?: Record<string, AuthorizationDefinitionFieldMetadata>;
}

export interface LogDataResult extends DataResult<Log> {
  canExport: boolean;
}

export interface UserDataResult extends DataResult<User> {
  canCreate: boolean;
  canExport: boolean;
}


export interface SettingDBDataResult extends DataResult<SettingDB> {
  canCreate?: boolean;
}
