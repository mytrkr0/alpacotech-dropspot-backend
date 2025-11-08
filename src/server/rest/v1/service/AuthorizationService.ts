
import Authorizations from '../../../../authorization/Authorizations';
import DynamicAuthorizationFactory from '../../../../authorization/DynamicAuthorizationFactory';
import AppAuthError from '../../../../exception/AppAuthError';
import { AuthorizationActions, Action, AuthorizationFilter, Entity, AuthorizationContext } from '../../../../types/Authorization';
import { LogDataResult, UserDataResult, SettingDBDataResult } from '../../../../types/DataResult';
import { EntityData } from '../../../../types/GlobalType';
import { HTTPAuthError } from '../../../../types/HTTPError';
import { Log } from '../../../../types/Log';
import { HttpLogGetRequest } from '../../../../types/requests/HttpLogRequest';
import { HttpSettingGetRequest, HttpSettingsGetRequest } from '../../../../types/requests/HttpSettingRequest';
import { HttpUserGetRequest, HttpUsersGetRequest } from '../../../../types/requests/HttpUserRequest';
import { HttpDropGetRequest, HttpDropsGetRequest } from '../../../../types/requests/HttpDropRequest';

import { Setting } from '../../../../types/Setting';
import User from '../../../../types/User';
import UserToken from '../../../../types/UserToken';
import Drop from '../../../../types/Drop';
import DropStorage from '../../../../storage/mongodb/DropStorage';
import Utils from '../../../../utils/Utils';
import _ from 'lodash';

const MODULE_NAME = 'AuthorizationService';

export default class AuthorizationService {
  public static canPerformAction(authActions: AuthorizationActions, action: Action): boolean {
    return authActions[`can${action}`];
  }

  public static async checkAndGetUserAuthorizations(userToken: UserToken,
    filteredRequest: Partial<HttpUserGetRequest>, authAction: Action, entityData?: EntityData): Promise<AuthorizationFilter> {
    return AuthorizationService.checkAndGetEntityAuthorizations(Entity.USER, userToken, filteredRequest, filteredRequest.ID ? { UserID: filteredRequest.ID } : {}, authAction, entityData);
  }

  public static async checkAndGetLoggingAuthorizations(userToken: UserToken,
    filteredRequest: Partial<HttpLogGetRequest>, authAction: Action, entityData?: EntityData): Promise<AuthorizationFilter> {
    return AuthorizationService.checkAndGetEntityAuthorizations(Entity.LOGGING, userToken, filteredRequest, filteredRequest.ID ? { LogID: filteredRequest.ID } : {}, authAction, entityData);
  }

  public static async addLogsAuthorizations(userToken: UserToken, logs: LogDataResult, authorizationFilter: AuthorizationFilter): Promise<void> {
    // Add Meta Data
    logs.metadata = authorizationFilter.metadata;
    // Add Authorizations
    logs.canExport = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.LOGGING, Action.EXPORT, authorizationFilter);
    for (const log of logs.result) {
      AuthorizationService.addLogAuthorizations(userToken, log, authorizationFilter);
    }
  }

  public static addLogAuthorizations(userToken: UserToken, log: Log, authorizationFilter: AuthorizationFilter): void {
    log.canRead = true; // Always true as it should be filtered upfront
  }

  public static async checkAndGetLoggingsAuthorizations(userToken: UserToken, failsWithException = true): Promise<AuthorizationFilter> {
    const authorizations: AuthorizationFilter = {
      filters: {},
      dataSources: new Map(),
      projectFields: [],
      authorized: false,
    };
    // Check static & dynamic authorization
    await this.canPerformAuthorizationAction(userToken, Entity.LOGGING, Action.LIST, authorizations, {}, null, failsWithException);
    return authorizations;
  }


  public static async checkAndGetUsersInErrorAuthorizations(userToken: UserToken, filteredRequest: Partial<HttpUsersGetRequest>): Promise<AuthorizationFilter> {
    const authorizations: AuthorizationFilter = {
      filters: {},
      dataSources: new Map(),
      projectFields: [],
      authorized: false
    };
    // Check static & dynamic authorization
    await this.canPerformAuthorizationAction(userToken, Entity.USER, Action.IN_ERROR,
      authorizations, filteredRequest, null, true);
    return authorizations;
  }

  public static async addUsersAuthorizations(userToken: UserToken, users: UserDataResult, authorizationFilter: AuthorizationFilter): Promise<void> {
    // Add Meta Data
    users.metadata = authorizationFilter.metadata;
    // Add Authorizations
    users.canCreate = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.USER, Action.CREATE, authorizationFilter);


    for (const user of users.result) {
      await AuthorizationService.addUserAuthorizations(userToken, user, authorizationFilter);
    }
  }

  public static async addUserAuthorizations(userToken: UserToken, user: User, authorizationFilter: AuthorizationFilter): Promise<void> {
    user.canRead = true; // Always true as it should be filtered upfront
    user.canUpdate = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.USER, Action.UPDATE, authorizationFilter, { UserID: user.id }, user);
    user.canDelete = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.USER, Action.DELETE, authorizationFilter, { UserID: user.id }, user);
    Utils.removeCanPropertiesWithFalseValue(user);
  }

  public static async checkAndGetUsersAuthorizations(userToken: UserToken,
    authAction: Action, filteredRequest?: Partial<HttpUsersGetRequest>, failsWithException = true): Promise<AuthorizationFilter> {
    const authorizations: AuthorizationFilter = {
      filters: {},
      dataSources: new Map(),
      projectFields: [],
      authorized: false,
    };
    // Check static & dynamic authorization
    await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.USER, authAction, authorizations, filteredRequest, null, failsWithException);
    return authorizations;
  }


  public static async checkAndGetSettingAuthorizations(userToken: UserToken, filteredRequest: Partial<HttpSettingGetRequest>,
    authAction: Action, entityData?: EntityData): Promise<AuthorizationFilter> {
    return AuthorizationService.checkAndGetEntityAuthorizations(Entity.SETTING, userToken, filteredRequest, filteredRequest.ID ? { SettingID: filteredRequest.ID } : {}, authAction, entityData);
  }

  public static async checkAndGetDropAuthorizations(userToken: UserToken,
    filteredRequest: Partial<HttpDropGetRequest>, authAction: Action, entityData?: EntityData): Promise<AuthorizationFilter> {
    return AuthorizationService.checkAndGetEntityAuthorizations(Entity.DROP, userToken, filteredRequest, filteredRequest.ID ? { DropID: filteredRequest.ID } : {}, authAction, entityData);
  }

  public static async checkAndGetDropsAuthorizations(userToken: UserToken,
    authAction: Action, filteredRequest?: Partial<HttpDropsGetRequest>, failsWithException = true): Promise<AuthorizationFilter> {
    const authorizations: AuthorizationFilter = {
      filters: {},
      dataSources: new Map(),
      projectFields: [],
      authorized: false,
    };
    // Check static & dynamic authorization
    await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.DROP, authAction, authorizations, filteredRequest, null, failsWithException);
    return authorizations;
  }

  public static async addDropAuthorizations(userToken: UserToken, drop: Drop, authorizationFilter: AuthorizationFilter): Promise<void> {
    drop.canRead = true; // Always true as it should be filtered upfront
    drop.canUpdate = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.DROP, Action.UPDATE, authorizationFilter, { DropID: drop.id }, drop);
    drop.canDelete = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.DROP, Action.DELETE, authorizationFilter, { DropID: drop.id }, drop);

    // Check authorization first
    const hasJoinAuth = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.DROP, Action.JOIN, authorizationFilter, { DropID: drop.id }, drop);
    const hasLeaveAuth = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.DROP, Action.LEAVE, authorizationFilter, { DropID: drop.id }, drop);
    const hasClaimAuth = await AuthorizationService.canPerformAuthorizationAction(userToken, Entity.DROP, Action.CLAIM, authorizationFilter, { DropID: drop.id }, drop);

    // Check actual waitlist and claim status
    const isInWaitList = await DropStorage.isUserInWaitList(drop.id, userToken.id);
    const isClaimed = await DropStorage.isUserClaimedDrop(drop.id, userToken.id);

    // Set flags based on both authorization and actual status
    drop.canJoin = hasJoinAuth && !isInWaitList && !isClaimed;
    drop.canLeave = hasLeaveAuth && isInWaitList && !isClaimed;
    drop.canClaim = hasClaimAuth && isInWaitList && !isClaimed;

    Utils.removeCanPropertiesWithFalseValue(drop);
  }

  private static filterProjectFields(authFields: string[], httpProjectField: string): string[] {
    // Init with authorization fields
    let applicableProjectedFields = authFields;
    // Remove '*'
    if (!Utils.isEmptyArray(applicableProjectedFields)) {
      applicableProjectedFields = applicableProjectedFields.filter((field) => field !== '*');
    }
    // Build and clean http projected field to only contain authorized fields
    let httpProjectFields = AuthorizationService.httpFilterProjectToArray(httpProjectField);
    if (!Utils.isEmptyArray(applicableProjectedFields) && !Utils.isEmptyArray(httpProjectFields)) {
      httpProjectFields = httpProjectFields.filter(
        (httpProjectField) => applicableProjectedFields.includes(httpProjectField));
    }
    if (!Utils.isEmptyArray(httpProjectFields)) {
      return httpProjectFields;
    }
    return applicableProjectedFields;
  }

  private static async processDynamicFilters(userToken: UserToken, authAction: Action, authEntity: Entity,
    authorizationFilters: AuthorizationFilter, authorizationContext: AuthorizationContext,
    extraFilters?: Record<string, any>, entityData?: EntityData): Promise<void> {
    if (!Utils.isEmptyArray(authorizationContext.filters)) {
      // First array is an AND between filters
      for (let filtersToProcess of authorizationContext.filters) {
        authorizationFilters.authorized = false;
        // Array?
        if (!Array.isArray(filtersToProcess)) {
          filtersToProcess = [filtersToProcess];
        }
        let authorized = false;
        // Second array is an OR between filters
        for (const filterToProcess of filtersToProcess) {
          // Get the filter
          const dynamicFilter = await DynamicAuthorizationFactory.getDynamicFilter(userToken, filterToProcess, authorizationFilters.dataSources);
          if (!dynamicFilter) {
            // Filter not found -> Not authorized (all auth filter MUST work)
            throw new AppAuthError({
              errorCode: HTTPAuthError.FORBIDDEN,
              user: userToken,
              action: authAction, entity: authEntity,
              module: MODULE_NAME, method: 'processDynamicFilters'
            });
          }
          // Process the filter
          dynamicFilter.processFilter(authorizationFilters, extraFilters, entityData);
          // Negate the filter
          if (dynamicFilter.isNegateFilter()) {
            authorizationFilters.authorized = !authorizationFilters.authorized;
          }
          authorized = authorized || authorizationFilters.authorized;
        }
        // Assign
        authorizationFilters.authorized = authorized;
        // Failed?
        if (!authorizationFilters.authorized) {
          return;
        }
      }
    }
  }

  private static processDynamicAsserts(userToken: UserToken, authAction: Action, authEntity: Entity,
    authorizationFilters: AuthorizationFilter, authorizationContext: AuthorizationContext, entityData?: EntityData): void {
    if (entityData && !Utils.isEmptyArray(authorizationContext.asserts)) {
      // First array is an AND between assertions
      for (let assertsToProcess of authorizationContext.asserts) {
        authorizationFilters.authorized = false;
        // Array?
        if (!Array.isArray(assertsToProcess)) {
          assertsToProcess = [assertsToProcess];
        }
        let authorized = false;
        // Second array is an OR between assertions
        for (const assertToProcess of assertsToProcess) {
          // Get the assertion
          const dynamicAssert = DynamicAuthorizationFactory.getDynamicAssert(userToken, assertToProcess);
          if (!dynamicAssert) {
            // Assertion not found -> Not authorized (all auth filter MUST work)
            throw new AppAuthError({
              errorCode: HTTPAuthError.FORBIDDEN,
              user: userToken,
              action: authAction, entity: authEntity,
              module: MODULE_NAME, method: 'processDynamicAsserts'
            });
          }
          // Process the assertion
          authorizationFilters.authorized = dynamicAssert.processAssert(entityData);
          // Negate the assertion
          if (dynamicAssert.isNegateAssert()) {
            authorizationFilters.authorized = !authorizationFilters.authorized;
          }
          authorized = authorized || authorizationFilters.authorized;
        }
        // Assign
        authorizationFilters.authorized = authorized;
        // Failed?
        if (!authorizationFilters.authorized) {
          return;
        }
      }
    }
  }

  private static async canPerformAuthorizationAction(userToken: UserToken,
    authEntity: Entity, authAction: Action, authorizationFilters: AuthorizationFilter,
    filteredRequest?: Record<string, any>, entityData?: EntityData, failsWithException = false): Promise<boolean> {
    // Check static auth
    const authorizationContext: AuthorizationContext = {};
    const authResult = await Authorizations.can(userToken, authEntity, authAction, authorizationContext);
    authorizationFilters.authorized = authResult.authorized;
    if (!authorizationFilters.authorized) {
      if (failsWithException) {
        throw new AppAuthError({
          errorCode: HTTPAuthError.FORBIDDEN,
          user: userToken,
          action: authAction, entity: authEntity,
          module: MODULE_NAME, method: 'canPerformAuthorizationAction',
        });
      }
      return false;
    }
    // Process Dynamic Filters
    await AuthorizationService.processDynamicFilters(userToken, authAction, authEntity,
      authorizationFilters, authorizationContext, filteredRequest, entityData);
    if (authorizationFilters.authorized) {
      // Keep the Meta Data
      authorizationFilters.metadata = authResult.context.metadata;
      // Process Dynamic Assertions
      AuthorizationService.processDynamicAsserts(userToken, authAction, authEntity,
        authorizationFilters, authorizationContext, entityData);
    }
    // Filter projected fields
    authorizationFilters.projectFields = AuthorizationService.filterProjectFields(
      authResult.fields, filteredRequest?.ProjectFields);
    return authorizationFilters.authorized;
  }

  private static async checkAndGetEntityAuthorizations(authEntity: Entity, userToken: UserToken,
    filteredRequest: Record<string, any>, entityID: Record<string, any>, authAction: Action, entityData?: EntityData): Promise<AuthorizationFilter> {
    const authorizations: AuthorizationFilter = {
      filters: {},
      dataSources: new Map(),
      projectFields: [],
      authorized: false,
    };
    // Check Static Auths
    const authorizationContext: AuthorizationContext = {};
    const authResult = await Authorizations.can(userToken, authEntity, authAction, authorizationContext);
    authorizations.authorized = authResult.authorized;
    if (!authorizations.authorized) {
      throw new AppAuthError({
        errorCode: HTTPAuthError.FORBIDDEN,
        user: userToken,
        action: authAction, entity: authEntity,
        module: MODULE_NAME, method: 'checkAndGetEntityAuthorizations',
      });
    }
    // Process Dynamic Filters
    await AuthorizationService.processDynamicFilters(userToken, authAction, authEntity,
      authorizations, authorizationContext, entityID, entityData);
    if (!authorizations.authorized) {
      throw new AppAuthError({
        errorCode: HTTPAuthError.FORBIDDEN,
        user: userToken,
        action: authAction, entity: authEntity,
        module: MODULE_NAME, method: 'checkAndGetEntityAuthorizations',
      });
    }
    // Keep the Meta Data
    authorizations.metadata = authResult.context.metadata;
    // Process Dynamic Assertions
    AuthorizationService.processDynamicAsserts(userToken, authAction, authEntity,
      authorizations, authorizationContext, entityData);
    if (!authorizations.authorized) {
      throw new AppAuthError({
        errorCode: HTTPAuthError.FORBIDDEN,
        user: userToken,
        action: authAction, entity: authEntity,
        module: MODULE_NAME, method: 'checkAndGetEntityAuthorizations',
      });
    }
    // Filter projected fields
    authorizations.projectFields = AuthorizationService.filterProjectFields(authResult.fields,
      filteredRequest.ProjectFields);
    return authorizations;
  }

  private static httpFilterProjectToArray(httpProjectFields: string): string[] {
    if (httpProjectFields) {
      return httpProjectFields.split('|');
    }
  }
}
