import DynamicAuthorizationDataSource from '../authorization/DynamicAuthorizationDataSource';

export interface AuthorizationDefinition {
  admin: AuthorizationDefinitionRole;
  basic: AuthorizationDefinitionRole;
}
export interface AuthorizationDefinitionRole {
  grants: AuthorizationDefinitionGrant[];
  $extend?: Record<string, unknown>;
}

export interface AuthorizationDefinitionGrant {
  resource: Entity;
  action: Action | Action[];
  args?: Record<string, unknown>;
  condition?: AuthorizationDefinitionCondition;
  attributes?: string[];
}

export interface AuthorizationDefinitionCondition {
  Fn: string;
  args: AuthorizationDefinitionConditionArgs | AuthorizationDefinitionConditionArgs[] | AuthorizationDefinitionCondition[] | Record<string, unknown>;
}

export interface AuthorizationDefinitionConditionArgs {
  filters: string[];
  asserts: string[];
  metadata?: Record<string, AuthorizationDefinitionFieldMetadata>;
}

export interface AuthorizationDefinitionFieldMetadata {
  visible: boolean;
  enabled: boolean;
  mandatory: boolean;
  values: string[] | boolean[] | number[],
  defaultValue: string | boolean | number,
}

export interface AuthorizationResult {
  authorized: boolean;
  fields: string[];
  context: AuthorizationContext;
}

export interface AuthorizationFilter {
  filters: Record<string, any>;
  authorized: boolean;
  dataSources: Map<DynamicAuthorizationDataSourceName, DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>>;
  projectFields: string[];
  metadata?: Record<string, AuthorizationDefinitionFieldMetadata>;
}

export interface DynamicAuthorizationsFilter {
  UserID: string;
  SiteID: string;
  CompanyID: string;
}

export enum DynamicFilter { USER_ID = 'UserID' }

export interface Grant {
  resource: Entity;
  action: Action | Action[];
  attributes?: string[];
  args?: any;
  condition?: any;
}

export enum Entity {
  USER = 'User',
  LOGGING = 'Logging',
  SETTING = 'Setting',
  ASYNC_TASK = 'AsyncTask',
  DROP = 'Drop',
  WAITLIST = 'Waitlist',
  CLAIM = 'Claim',
}

export enum Action {
  READ = 'Read',
  CREATE = 'Create',
  UPDATE = 'Update',
  REPLACE = 'Replace',
  REVOKE = 'Revoke',
  DELETE = 'Delete',
  LOGOUT = 'Logout',
  LOGIN = 'Login',
  LIST = 'List',
  IN_ERROR = 'InError',
  RESET = 'Reset',
  ASSIGN = 'Assign',
  UNASSIGN = 'Unassign',
  EXPORT = 'Export',
  RESOLVE = 'Resolve',
  JOIN = 'Join',
  CLAIM = 'Claim',
  LEAVE = 'Leave',
}

export interface AuthorizationContext {
  owner?: string;
  user?: string;
  UserID?: string;
  asset?: string;
  assets?: string[];
  filters?: DynamicAuthorizationFilterName[] | [DynamicAuthorizationFilterName[]];
  asserts?: DynamicAuthorizationAssertName[] | [DynamicAuthorizationAssertName[]];
  metadata?: Record<string, AuthorizationDefinitionFieldMetadata>;
}

export interface AuthorizationActions {
  canRead?: boolean;
  canUpdate?: boolean;
  canDelete?: boolean;
  canListUsers?: boolean;
  canJoin?: boolean;
  canLeave?: boolean;
  canClaim?: boolean;
  projectFields?: string[];
  metadata?: Record<string, unknown>;
}



export enum DynamicAuthorizationFilterName {
  OWN_USER = 'OwnUser',
  LOCAL_ISSUER = 'LocalIssuer',
  EXCLUDE_ACTION = 'ExcludeAction',
}

export enum DynamicAuthorizationAssertName {
  OWN_USER = 'OwnUser',
  BASIC_USER = 'BasicUser',
  USER_MANDATORY = 'UserMandatory',
}

export enum DynamicAuthorizationDataSourceName {
  OWN_USER = 'OwnUser',
  EXCLUDE_ACTION = 'ExcludeAction',
}

export interface DynamicAuthorizationDataSourceData { }


export interface OwnUserDynamicAuthorizationDataSourceData extends DynamicAuthorizationDataSourceData {
  userID?: string;
}
