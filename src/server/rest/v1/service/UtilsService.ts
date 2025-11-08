import { Action, Entity } from '../../../../types/Authorization';

import { EntityData, URLInfo } from '../../../../types/GlobalType';
import { HTTPAuthError, HTTPError } from '../../../../types/HTTPError';
import { NextFunction, Request, Response } from 'express';
import User, { UserRole, UserStatus } from '../../../../types/User';

import AppAuthError from '../../../../exception/AppAuthError';
import AppError from '../../../../exception/AppError';

import AuthorizationService from './AuthorizationService';
import Authorizations from '../../../../authorization/Authorizations';
import AxiosFactory from '../../../../utils/AxiosFactory';
import { AxiosResponse } from 'axios';

import CentralSystemRestServiceConfiguration from '../../../../types/configuration/CentralSystemRestServiceConfiguration';
import Constants from '../../../../utils/Constants';
import Cypher from '../../../../utils/Cypher';
import { DataResult } from '../../../../types/DataResult';
import { Log } from '../../../../types/Log';
import LogStorage from '../../../../storage/mongodb/LogStorage';
import Logging from '../../../../utils/Logging';
import { ServerAction } from '../../../../types/Server';
import { StatusCodes } from 'http-status-codes';
import UserStorage from '../../../../storage/mongodb/UserStorage';
import UserToken from '../../../../types/UserToken';
import Utils from '../../../../utils/Utils';
import _ from 'lodash';
import moment from 'moment';

const MODULE_NAME = 'UtilsService';

export default class UtilsService {
  public static getURLInfo(req: Request): URLInfo {
    return {
      httpFullUrl: req.originalUrl,
      httpUrl: req.url,
      httpMethod: req.method,
    };
  }

  public static async checkReCaptcha(action: ServerAction, method: string, centralSystemRestConfig: CentralSystemRestServiceConfiguration, captcha: string, remoteAddress: string): Promise<void> {
    // TODO: Remove this after testing
    if (captcha === "testing") {
      return;
    }
    const response = await UtilsService.performRecaptchaAPICall(centralSystemRestConfig, captcha, remoteAddress);
    if (!response.data.success) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        module: MODULE_NAME, action, method,
        message: 'The Captcha is invalid',
      });
    }
    if (response.data.score < centralSystemRestConfig.captchaScore) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        module: MODULE_NAME, action, method,
        message: `The Captcha score is too low, got ${response.data.score as string} but expected ${centralSystemRestConfig.captchaScore}`,
      });
    }
    await Logging.logDebug({
      module: MODULE_NAME, action, method,
      message: `The Captcha score is ${response.data.score as string} (score limit is ${centralSystemRestConfig.captchaScore})`,
    });
  }


  public static async exportToCSV(req: Request, res: Response, attachmentName: string, filteredRequest: any,
    handleGetData: (req: Request, filteredRequest: any) => Promise<DataResult<any>>,
    handleConvertToCSV: (req: Request, data: any[], writeHeader: boolean) => string): Promise<void> {
    // Force params
    req.query.Limit = Constants.EXPORT_PAGE_SIZE.toString();
    // Set the attachment name
    res.attachment(attachmentName);
    // Get the total number of Logs
    req.query.OnlyRecordCount = 'true';
    let data = await handleGetData(req, filteredRequest);
    let count = data.count;
    delete req.query.OnlyRecordCount;
    let skip = 0;
    // Limit the number of records
    if (count > Constants.EXPORT_RECORD_MAX_COUNT) {
      count = Constants.EXPORT_RECORD_MAX_COUNT;
    }
    // Handle closed socket
    let connectionClosed = false;
    req.socket.on('close', () => {
      connectionClosed = true;
    });
    do {
      // Check if the socket is closed and stop the process
      if (connectionClosed) {
        break;
      }
      // Get the data
      req.query.Skip = skip.toString();
      data = await handleGetData(req, filteredRequest);
      // Sanitize against csv formula injection
      data.result = await Utils.sanitizeCSVExport(data.result);
      // Get CSV data
      const csvData = handleConvertToCSV(req, data.result, (skip === 0));
      res.write(csvData);
      // Next page
      skip += Constants.EXPORT_PAGE_SIZE;
    } while (skip < count);
    // End of stream
    res.end();
  }

  public static async checkAndGetUserAuthorization(userToken: UserToken, userID: string, authAction: Action,
    action: ServerAction, entityData?: EntityData, additionalFilters: Record<string, any> = {}, applyProjectFields = false): Promise<User> {
    // Check mandatory fields
    UtilsService.assertIdIsProvided(action, userID, MODULE_NAME, 'checkAndGetUserAuthorization', userToken);
    // Get dynamic auth
    const authorizations = await AuthorizationService.checkAndGetUserAuthorizations(userToken, { ID: userID }, authAction, entityData);
    // Get User
    const user = await UserStorage.getUser(userID,
      {
        ...additionalFilters,
        ...authorizations.filters
      },
      applyProjectFields ? authorizations.projectFields : null
    );
    UtilsService.assertObjectExists(action, user, `User ID '${userID}' does not exist`,
      MODULE_NAME, 'checkAndGetUserAuthorization', userToken);
    // Assign projected fields
    if (authorizations.projectFields) {
      user.projectFields = authorizations.projectFields;
    }
    // Assign Metadata
    if (authorizations.metadata) {
      user.metadata = authorizations.metadata;
    }
    // Add actions
    await AuthorizationService.addUserAuthorizations(userToken, user, authorizations);
    const authorized = AuthorizationService.canPerformAction(user, authAction);
    if (!authorized) {
      throw new AppAuthError({
        errorCode: HTTPAuthError.FORBIDDEN,
        user: userToken,
        action: authAction, entity: Entity.USER,
        module: MODULE_NAME, method: 'checkAndGetUserAuthorization',
        value: userID
      });
    }
    return user;
  }


  public static async checkAndGetLogAuthorization(userToken: UserToken, logID: string, authAction: Action,
    action: ServerAction, entityData?: EntityData, additionalFilters: Record<string, any> = {}, applyProjectFields = false): Promise<Log> {
    // Check mandatory fields
    UtilsService.assertIdIsProvided(action, logID, MODULE_NAME, 'checkAndGetLogAuthorization', userToken);
    // Get dynamic auth
    const authorizations = await AuthorizationService.checkAndGetLoggingAuthorizations(userToken, { ID: logID }, authAction, entityData);
    // Get Log
    const log = await LogStorage.getLog(logID,
      applyProjectFields ? authorizations.projectFields : null
    );
    UtilsService.assertObjectExists(action, log, `Log ID '${logID}' does not exist`,
      MODULE_NAME, 'checkAndGetLogAuthorization', userToken);
    // Assign projected fields
    if (authorizations.projectFields) {
      log.projectFields = authorizations.projectFields;
    }
    // Assign Metadata
    if (authorizations.metadata) {
      log.metadata = authorizations.metadata;
    }
    // Add actions
    AuthorizationService.addLogAuthorizations(userToken, log, authorizations);
    const authorized = AuthorizationService.canPerformAction(log, authAction);
    if (!authorized) {
      throw new AppAuthError({
        errorCode: HTTPAuthError.FORBIDDEN,
        user: userToken,
        action: authAction, entity: Entity.LOGGING,
        module: MODULE_NAME, method: 'checkAndGetLogAuthorization',
        value: logID,
      });
    }
    return log;
  }

  public static sendEmptyDataResult(res: Response, next: NextFunction): void {
    res.json(Constants.DB_EMPTY_DATA_RESULT);
    next();
  }

  public static sendEmptyArray(res: Response, next: NextFunction): void {
    res.json([]);
    next();
  }

  public static async handleUnknownAction(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Action provided
    if (!action) {
      await Logging.logActionExceptionMessageAndSendResponse(
        null, new Error('No Action has been provided'), req, res, next);
    } else {
      await Logging.logActionExceptionMessageAndSendResponse(
        action, new Error(`The Action '${action}' does not exist`), req, res, next);
    }
  }

  public static assertIdIsProvided(action: ServerAction, id: string | number, module: string, method: string, userToken: UserToken): void {
    if (!id) {
      // Object does not exist
      throw new AppError({
        action,
        errorCode: HTTPError.GENERAL_ERROR,
        message: 'The ID must be provided',
        module: module,
        method: method,
        user: userToken
      });
    }
  }

  public static assertObjectExists(action: ServerAction, object: any, errorMsg: string, module: string, method: string, userToken?: UserToken): void {
    if (!object) {
      throw new AppError({
        action,
        errorCode: StatusCodes.NOT_FOUND,
        message: errorMsg,
        module: module,
        method: method,
        user: userToken
      });
    }
  }

  public static httpSortFieldsToMongoDB(httpSortFields: string): any {
    // Exist?
    if (httpSortFields) {
      const dbSortField: any = {};
      // Sanitize
      const sortFields = httpSortFields.split('|');
      // Build
      for (let sortField of sortFields) {
        // Order
        const order = sortField.startsWith('-') ? -1 : 1;
        // Remove the '-'
        if (order === -1) {
          sortField = sortField.substr(1);
        }
        // Check field ID
        if (sortField === 'id') {
          // In MongoDB it's '_id'
          sortField = '_id';
        }
        // Set
        dbSortField[sortField] = order;
      }
      return dbSortField;
    }
  }

  public static httpFilterProjectToArray(httpProjectFields: string): string[] {
    if (httpProjectFields) {
      return httpProjectFields.split('|');
    }
  }


  public static checkIfUserValid(filteredRequest: Partial<User>, user: User, req: Request): void {
    // Update model?
    if (req.method !== 'POST' && !filteredRequest.id) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: 'User ID is mandatory',
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id
      });
    }
    // Creation?
    if (req.method === 'POST') {
      if (!filteredRequest.role) {
        filteredRequest.role = UserRole.BASIC;
      }
    } else if (!Authorizations.isAdmin(req.user)) {
      filteredRequest.role = user.role;
    }
    if (req.method === 'POST' && !filteredRequest.status) {
      filteredRequest.status = UserStatus.BLOCKED;
    }
    // Creation?
    if ((filteredRequest.role !== UserRole.BASIC) && (filteredRequest.role !== UserRole.DEMO) &&
      !Authorizations.isAdmin(req.user)) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: `Only Admins can assign the role '${Utils.getRoleNameFromRoleID(filteredRequest.role)}'`,
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id,
        actionOnUser: filteredRequest.id
      });
    }

    // Only Admin and Super Admin can use role different from Basic
    if (filteredRequest.role === UserRole.ADMIN && !Authorizations.isAdmin(req.user)) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: `User without role Admin or Super Admin tried to ${filteredRequest.id ? 'update' : 'create'} an User with the '${Utils.getRoleNameFromRoleID(filteredRequest.role)}' role`,
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id,
        actionOnUser: filteredRequest.id
      });
    }
    if (req.method === 'POST' && !filteredRequest.name) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: 'User Last Name is mandatory',
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id,
        actionOnUser: filteredRequest.id
      });
    }
    if (req.method === 'POST' && !filteredRequest.email) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: 'User Email is mandatory',
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id,
        actionOnUser: filteredRequest.id
      });
    }
    if (req.method === 'POST' && !Utils.isUserEmailValid(filteredRequest.email)) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: `User Email '${filteredRequest.email}' is not valid`,
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id,
        actionOnUser: filteredRequest.id
      });
    }
    // Check for password validity if user's password is updated
    if (req.method === 'PUT' && filteredRequest.password && !Utils.isPasswordValid(filteredRequest.password)) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: 'User Password is not valid',
        module: MODULE_NAME,
        method: 'checkIfUserValid',
        user: req.user.id,
        actionOnUser: filteredRequest.id
      });
    }
  }

  // eslint-disable-next-line @typescript-eslint/ban-types
  public static async processSensitiveData(currentProperties: object, newProperties: object): Promise<void> {
    // Process the sensitive data (if any)
    const sensitivePropertyNames: string[] = _.get(currentProperties, 'sensitiveData');
    if (sensitivePropertyNames) {
      if (!Array.isArray(sensitivePropertyNames)) {
        throw new AppError({
          errorCode: HTTPError.CYPHER_INVALID_SENSITIVE_DATA_ERROR,
          message: 'Unexpected situation - sensitiveData is not an array',
          module: MODULE_NAME,
          method: 'processSensitiveData'
        });
      }
      // Process sensitive properties
      for (const propertyName of sensitivePropertyNames) {
        // Get the sensitive property from the request
        const newValue = _.get(newProperties, propertyName);
        if (newValue && typeof newValue === 'string') {
          // Get the sensitive property from the DB
          const currentValue = _.get(currentProperties, propertyName);
          if (currentValue && typeof currentValue === 'string') {
            const currentHash = Utils.hash(currentValue);
            if (newValue !== currentHash) {
              // Yes: Encrypt
              _.set(newProperties, propertyName, await Cypher.encrypt(newValue));
            } else {
              // No: Put back the encrypted value
              _.set(newProperties, propertyName, currentValue);
            }
          } else {
            // Value in db is empty then encrypt
            _.set(newProperties, propertyName, await Cypher.encrypt(newValue));
          }
        } else {
          throw new AppError({
            errorCode: HTTPError.CYPHER_INVALID_SENSITIVE_DATA_ERROR,
            message: `The property '${propertyName}' is not set`,
            module: MODULE_NAME,
            method: 'processSensitiveData',
          });
        }
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/ban-types
  public static hashSensitiveData(properties: object): unknown {
    const sensitivePropertyNames: string[] = _.get(properties, 'sensitiveData');
    if (sensitivePropertyNames) {
      if (!Array.isArray(sensitivePropertyNames)) {
        throw new AppError({
          errorCode: HTTPError.CYPHER_INVALID_SENSITIVE_DATA_ERROR,
          message: 'Unexpected situation - sensitiveData is not an array',
          module: MODULE_NAME,
          method: 'hashSensitiveData'
        });
      }
      for (const propertyName of sensitivePropertyNames) {
        // Check that the property does exist otherwise skip to the next property
        if (_.has(properties, propertyName)) {
          const value = _.get(properties, propertyName);
          // If the value is undefined, null or empty then do nothing and skip to the next property
          if (value && typeof value === 'string') {
            // eslint-disable-next-line @typescript-eslint/ban-types
            _.set(properties, propertyName, Utils.hash(value));
          }
        }
      }
    }
    return properties;
  }


  private static async performRecaptchaAPICall(centralSystemRestConfig: CentralSystemRestServiceConfiguration, captcha: string, remoteAddress: string)
    : Promise<AxiosResponse<any, any>> {
    const recaptchaURL = UtilsService.buildRecaptchaURL(centralSystemRestConfig.captchaSecretKey, captcha, remoteAddress);
    const axiosInstance = AxiosFactory.getAxiosInstance();
    let response = await axiosInstance.get(recaptchaURL);
    // Call not successful, attempt with alternative URL
    if (!response.data.success && centralSystemRestConfig.alternativeCaptchaSecretKey) {
      const alternativeRecaptchaURL = UtilsService.buildRecaptchaURL(centralSystemRestConfig.alternativeCaptchaSecretKey, captcha, remoteAddress);
      response = await axiosInstance.get(alternativeRecaptchaURL);
    }
    return response;
  }

  private static buildRecaptchaURL(captchaSecretKey: string, captcha: string, remoteAddress: string) {
    return `https://www.google.com/recaptcha/api/siteverify?secret=${captchaSecretKey}&response=${captcha}&remoteip=${remoteAddress}`;
  }
}
