import { Action, AuthorizationContext, AuthorizationResult, DynamicAuthorizationDataSourceName, Entity } from '../types/Authorization';
import User, { UserRole } from '../types/User';
import AuthorizationConfiguration from '../types/configuration/AuthorizationConfiguration';
import AuthorizationsManager from './AuthorizationsManager';
import Configuration from '../utils/Configuration';
import Constants from '../utils/Constants';
import Logging from '../utils/Logging'
import { ServerAction } from '../types/Server';
import SessionHashService from '../server/rest/v1/service/SessionHashService';
import UserToken from '../types/UserToken';
import Utils from '../utils/Utils';
import _ from 'lodash';

const MODULE_NAME = 'Authorizations';

export default class Authorizations {

  private static configuration: AuthorizationConfiguration;

  public static async buildUserToken(user: User): Promise<UserToken> {
    const currency = Constants.DEFAULT_CURRENCY;
    const authDefinition = AuthorizationsManager.getInstance();
    const rolesACL = Authorizations.getAuthGroupsFromUser(user.role);
    const { id, name, surname, mobile, email, locale, role } = user;
    return {
      id, name, surname, mobile, email, locale, role, rolesACL, currency,
      language: Utils.getLanguageFromLocale(locale),
      userHashID: SessionHashService.buildUserHashID(user),
      scopes: await authDefinition.getScopes(rolesACL),
      activeComponents: [] // for future use
    };
  }

  public static async canListLoggings(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.LOGGING, Action.LIST);
  }

  public static async canReadLog(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.LOGGING, Action.READ);
  }


  public static async canListUsers(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.LIST, authContext);
  }

  public static async canListUsersInErrors(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.IN_ERROR, authContext);
  }


  public static async canReadUser(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.READ, authContext);
  }

  public static async canCreateUser(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.CREATE, authContext);
  }

  public static async canExportUsers(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.EXPORT, authContext);
  }

  public static async canUpdateUser(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.UPDATE, authContext);
  }

  public static async canDeleteUser(loggedUser: UserToken, authContext?: AuthorizationContext): Promise<AuthorizationResult> {
    return Authorizations.can(loggedUser, Entity.USER, Action.DELETE, authContext);
  }

  public static async canListSettings(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.SETTING, Action.LIST);
  }

  public static async canReadSetting(loggedUser: UserToken, context?: AuthorizationContext): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.SETTING, Action.READ, context);
  }

  public static async canDeleteSetting(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.SETTING, Action.DELETE);
  }

  public static async canCreateSetting(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.SETTING, Action.CREATE);
  }

  public static async canUpdateSetting(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.SETTING, Action.UPDATE);
  }

  public static async canListDrops(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.LIST);
  }

  public static async canReadDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.READ);
  }

  public static async canCreateDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.CREATE);
  }

  public static async canUpdateDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.UPDATE);
  }

  public static async canDeleteDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.DELETE);
  }

  public static async canJoinDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.JOIN);
  }

  public static async canLeaveDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.LEAVE);
  }

  public static async canClaimDrop(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.DROP, Action.CLAIM);
  }
  public static async canListWaitLists(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.LIST);
  }

  public static async canReadWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.READ);
  }

  public static async canCreateWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.CREATE);
  }

  public static async canUpdateWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.UPDATE);
  }

  public static async canDeleteWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.DELETE);
  }

  public static async canJoinWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.JOIN);
  }

  public static async canLeaveWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.LEAVE);
  }

  public static async canClaimWaitList(loggedUser: UserToken): Promise<boolean> {
    return Authorizations.canPerformAction(loggedUser, Entity.WAITLIST, Action.CLAIM);
  }

  public static isAdmin(user: UserToken | User): boolean {
    return user.role === UserRole.ADMIN;
  }

  public static isBasic(user: UserToken | User): boolean {
    return user.role === UserRole.BASIC;
  }

  public static isDemo(user: UserToken | User): boolean {
    return user.role === UserRole.DEMO;
  }

  public static async can(loggedUser: UserToken, entity: Entity, action: Action, context?: AuthorizationContext): Promise<AuthorizationResult> {
    const authDefinition = AuthorizationsManager.getInstance();
    const result = await authDefinition.canPerformAction(loggedUser.rolesACL, entity, action, context);
    if (!result.authorized && Authorizations.getConfiguration().debug) {
      void Logging.logInfo({
        user: loggedUser,
        action: ServerAction.AUTHORIZATIONS,
        module: MODULE_NAME, method: 'canPerformAction',
        message: `Role ${loggedUser.role} Cannot ${action} on ${entity} with context ${JSON.stringify(context)}`,
      });
    }
    return result;
  }

  private static getConfiguration() {
    if (!Authorizations.configuration) {
      Authorizations.configuration = Configuration.getAuthorizationConfig();
    }
    return Authorizations.configuration;
  }

  private static getAuthGroupsFromUser(userRole: string): string[] {
    const roles: Array<string> = [];
    switch (userRole) {
      case UserRole.ADMIN:
        roles.push('admin');
        break;
      case UserRole.SUPER_ADMIN:
        roles.push('superAdmin');
        break;
      case UserRole.BASIC:
        roles.push('basic');
        break;
      case UserRole.DEMO:
        roles.push('demo');
        break;
    }
    return roles;
  }

  private static async canPerformAction(loggedUser: UserToken, entity: Entity, action: Action, context?: AuthorizationContext): Promise<boolean> {
    const authDefinition = AuthorizationsManager.getInstance();
    const authorized = await authDefinition.can(loggedUser.rolesACL, entity, action, context);
    if (!authorized && Authorizations.getConfiguration().debug) {
      void Logging.logInfo({
        action: ServerAction.AUTHORIZATIONS,
        module: MODULE_NAME, method: 'canPerformAction',
        message: `Role ${loggedUser.role} Cannot ${action} on ${entity} with context ${JSON.stringify(context)}`,
      });
    }
    return authorized;
  }
}
