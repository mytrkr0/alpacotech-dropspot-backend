import { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { Log, LogLevel } from '../types/Log';
import { NextFunction, Request, Response } from 'express';
import { ActionsResponse } from '../types/GlobalType';

import AppAuthError from '../exception/AppAuthError';
import AppError from '../exception/AppError';
import BackendError from '../exception/BackendError';
import Configuration from '../utils/Configuration';
import Constants from './Constants';
import { HTTPError } from '../types/HTTPError';
import LogConfiguration from '../types/configuration/LogConfiguration';
import LogStorage from '../storage/mongodb/LogStorage';
import { ServerAction } from '../types/Server';
import TraceConfiguration from '../types/configuration/TraceConfiguration';
import User from '../types/User';
import UserToken from '../types/UserToken';
import Utils from './Utils';
import chalk from 'chalk';
import sizeof from 'object-sizeof';

const MODULE_NAME = 'Logging';

export default class Logging {
  private static logConfig: LogConfiguration;
  private static traceConfig: TraceConfiguration;

  public static getConfiguration(): LogConfiguration {
    if (!this.logConfig) {
      this.logConfig = Configuration.getLogConfig();
    }
    return this.logConfig;
  }

  public static getTraceConfiguration(): TraceConfiguration {
    if (!this.traceConfig) {
      this.traceConfig = Configuration.getTraceConfig();
    }
    return this.traceConfig;
  }

  public static traceDatabaseRequestStart(): number {
    if (Logging.getTraceConfiguration().traceDatabase) {
      return Date.now();
    }
  }

  public static async traceDatabaseRequestEnd(module: string, method: string, timeStartMillis: number, request: any, response: any = {}): Promise<void> {
    if (Logging.getTraceConfiguration().traceDatabase) {
      // TODO : Implement
    }
  }

  public static async logDebug(log: Log): Promise<string> {
    log.level = LogLevel.DEBUG;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    return Logging.log(log);
  }

  public static async logInfo(log: Log): Promise<string> {
    log.level = LogLevel.INFO;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    return Logging.log(log);
  }

  public static async logWarning(log: Log): Promise<string> {
    log.level = LogLevel.WARNING;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    return Logging.log(log);
  }

  public static async logError(log: Log): Promise<string> {
    log.level = LogLevel.ERROR;
    return Logging.log(log);
  }

  public static logConsoleError(message: string): void {
    console.error(chalk.red(`${new Date().toLocaleString()} - ${message}`));
  }

  public static logConsoleWarning(message: string): void {
    console.warn(chalk.yellow(`${new Date().toLocaleString()} - ${message}`));
  }

  public static logConsoleInfo(message: string): void {
    console.info(chalk.green(`${new Date().toLocaleString()} - ${message}`));
  }

  public static logConsoleDebug(message: string): void {
    console.info(chalk.gray(`${new Date().toLocaleString()} - ${message}`));
  }

  public static async logActionsResponse(
    action: ServerAction, module: string, method: string, actionsResponse: ActionsResponse,
    messageSuccess: string, messageError: string, messageSuccessAndError: string,
    messageNoSuccessNoError: string, user?: UserToken): Promise<void> {
    // Replace
    messageSuccess = messageSuccess.replace('{{inSuccess}}', actionsResponse.inSuccess.toString());
    messageError = messageError.replace('{{inError}}', actionsResponse.inError.toString());
    messageSuccessAndError = messageSuccessAndError.replace('{{inSuccess}}', actionsResponse.inSuccess.toString());
    messageSuccessAndError = messageSuccessAndError.replace('{{inError}}', actionsResponse.inError.toString());
    // Success and Error
    if (actionsResponse.inSuccess > 0 && actionsResponse.inError > 0) {
      await Logging.logError({
        user,
        action, module, method,
        message: messageSuccessAndError
      });
      Utils.isDevelopmentEnv() && Logging.logConsoleError(messageSuccessAndError);
    } else if (actionsResponse.inSuccess > 0) {
      await Logging.logInfo({

        user,
        action, module, method,
        message: messageSuccess
      });
      Utils.isDevelopmentEnv() && Logging.logConsoleInfo(messageSuccess);
    } else if (actionsResponse.inError > 0) {
      await Logging.logError({

        user,
        action, module, method,
        message: messageError
      });
      Utils.isDevelopmentEnv() && Logging.logConsoleError(messageError);
    } else {
      await Logging.logInfo({

        user,
        action, module, method,
        message: messageNoSuccessNoError
      });
      Utils.isDevelopmentEnv() && Logging.logConsoleInfo(messageNoSuccessNoError);
    }
  }

  public static async traceExpressRequest(req: Request, res: Response, next: NextFunction, action?: ServerAction): Promise<void> {
    if (Logging.getTraceConfiguration().traceIngressHttp) {
      try {
        let userID: string;
        // Keep date/time
        req['timestamp'] = new Date();
        // Check User
        if (req.user) {
          const user = req.user;
          userID = user.id;
        }
        // Compute Length
        const sizeOfRequestDataKB = Utils.truncTo(Utils.createDecimal(
          sizeof({ headers: req.headers, query: req.query, body: req.body })
        ).div(1024).toNumber(), 2);
        const message = `Express HTTP Request << Req ${(sizeOfRequestDataKB > 0) ? sizeOfRequestDataKB : '?'} KB << ${req.method} '${req.url}'`;
        Utils.isDevelopmentEnv() && Logging.logConsoleInfo(message);
        await Logging.logDebug({
          action: action ?? ServerAction.HTTP_REQUEST,
          user: userID,
          message,
          module: MODULE_NAME, method: 'logExpressRequest',
          detailedMessages: {
            url: req.url,
            method: req.method,
            query: Utils.cloneObject(req.query),
            body: Utils.cloneObject(req.body),
            locale: req.locale,
            xhr: req.xhr,
            ip: req.ip,
            ips: req.ips,
            httpVersion: req.httpVersion,
            headers: req.headers,
          }
        });
      } finally {
        // Express call does not provide action
        if (!action) {
          next();
        }
      }
      // Express call does not provide action
    } else if (!action) {
      next();
    }
  }

  public static traceExpressResponse(req: Request, res: Response, next: NextFunction, action?: ServerAction): void {
    if (Logging.getTraceConfiguration().traceIngressHttp) {
      // TODO: Implement
    }
    // Express call does not provide action
    if (!action) {
      next();
    }
  }

  public static async traceExpressError(error: Error, req: Request, res: Response, next: NextFunction): Promise<void> {
    await Logging.logActionExceptionMessageAndSendResponse(
      error['params'] && error['params']['action'] ? error['params']['action'] : ServerAction.HTTP_ERROR, error, req, res, next);
    if (Logging.getTraceConfiguration().traceIngressHttp) {
      // Nothing done yet
    }
  }

  public static async traceAxiosRequest(request: AxiosRequestConfig): Promise<void> {
    if (Logging.getTraceConfiguration().traceEgressHttp) {
      request['timestamp'] = new Date();
      // Compute Length
      const sizeOfRequestDataKB = Utils.truncTo(Utils.createDecimal(
        sizeof(request)).div(1024).toNumber(), 2);

      const message = `Axios HTTP Request >> Req ${(sizeOfRequestDataKB > 0) ? sizeOfRequestDataKB : '?'} KB - ${request.method.toLocaleUpperCase()} '${request.url}'`;
      Utils.isDevelopmentEnv() && Logging.logConsoleInfo(message);
      await Logging.logDebug({
        action: Utils.getAxiosActionFromURL(request.url),
        module: Constants.MODULE_AXIOS, method: 'interceptor',
        message,
        detailedMessages: {
          request: Utils.cloneObject(request),
        }
      });
    }
  }

  public static async traceAxiosResponse(response: AxiosResponse): Promise<void> {
    if (Logging.getTraceConfiguration().traceEgressHttp) {
      // Compute duration
      let executionDurationMillis: number;
      if (response.config['timestamp']) {
        executionDurationMillis = (new Date().getTime() - response.config['timestamp'].getTime());
      }
      // Compute Length
      let sizeOfResponseDataKB = 0;
      if (response.config.headers['Content-Length']) {
        sizeOfResponseDataKB = Utils.truncTo(
          Utils.createDecimal(Utils.convertToInt(response.config.headers['Content-Length'])).div(1024).toNumber(), 2);
      } else if (response.data) {
        sizeOfResponseDataKB = Utils.truncTo(
          Utils.createDecimal(sizeof(response.data)).div(1024).toNumber(), 2);
      }
      const message = `Axios HTTP Response ${response.config['performanceID'] ? '- \'' + Utils.last5Chars(response.config['performanceID']) + '\' ' : ''}<< ${(executionDurationMillis > 0) ? executionDurationMillis : '?'} ms - Res ${(sizeOfResponseDataKB > 0) ? sizeOfResponseDataKB : '?'} KB << ${response.config.method.toLocaleUpperCase()}/${response.status} '${response.config.url}'`;
      Utils.isDevelopmentEnv() && Logging.logConsoleInfo(message);
      if (sizeOfResponseDataKB > Constants.PERF_MAX_DATA_VOLUME_KB) {
        const error = new Error(`Data must be < ${Constants.PERF_MAX_DATA_VOLUME_KB}`);
        await Logging.logWarning({
          action: ServerAction.PERFORMANCES,
          module: Constants.MODULE_AXIOS, method: 'logAxiosResponse',
          message: `${message}: ${error.message}`,
          detailedMessages: { error: error.stack }
        });
        if (Utils.isDevelopmentEnv()) {
          Logging.logConsoleWarning('====================================');
          Logging.logConsoleWarning(error.stack);
          Logging.logConsoleWarning(message);
          Logging.logConsoleWarning('====================================');
        }
      }
      if (executionDurationMillis > Constants.PERF_MAX_RESPONSE_TIME_MILLIS) {
        const error = new Error(`Execution must be < ${Constants.PERF_MAX_RESPONSE_TIME_MILLIS} ms, got ${(executionDurationMillis > 0) ? executionDurationMillis : '?'} ms`);
        await Logging.logWarning({
          action: ServerAction.PERFORMANCES,
          module: Constants.MODULE_AXIOS, method: 'logAxiosResponse',
          message: `${message}: ${error.message}`,
          detailedMessages: { error: error.stack }
        });
        if (Utils.isDevelopmentEnv()) {
          Logging.logConsoleWarning('====================================');
          Logging.logConsoleWarning(error.stack);
          Logging.logConsoleWarning(message);
          Logging.logConsoleWarning('====================================');
        }
      }
      try {
        await Logging.logDebug({
          action: Utils.getAxiosActionFromURL(response.config.url),
          message,
          module: Constants.MODULE_AXIOS, method: 'logAxiosResponse',
          detailedMessages: {
            status: response.status,
            statusText: response.statusText,
            request: Utils.cloneObject(response.config),
            headers: Utils.cloneObject(response.headers),
            response: Utils.cloneObject(response.data)
          }
        });
      } catch (error) {
        await Logging.logDebug({
          action: Utils.getAxiosActionFromURL(response.config.url),
          message: `Axios HTTP Response - ${(executionDurationMillis > 0) ? executionDurationMillis : '?'} ms - Res ${(sizeOfResponseDataKB > 0) ? sizeOfResponseDataKB : '?'} KB << ${response.config.method.toLocaleUpperCase()}/${response.status} '${response.config.url}'`,
          module: Constants.MODULE_AXIOS, method: 'logAxiosResponse',
          detailedMessages: {
            status: response.status,
            statusText: response.statusText
          }
        });
      }
    }
  }

  public static async traceAxiosError(error: AxiosError): Promise<void> {
    // Error handling is done outside to get the proper module information
    await Logging.logError({
      action: Utils.getAxiosActionFromURL(error.config?.url),
      message: `Axios HTTP Error >> ${error.config?.method?.toLocaleUpperCase()}/${error.response?.status} '${error.config?.url}' - ${error.message}`,
      module: Constants.MODULE_AXIOS, method: 'interceptor',
      detailedMessages: {
        url: error.config?.url,
        status: error.response?.status,
        statusText: error.response?.statusText,
        message: error.message,
        response: error.response?.data,
        axiosError: Utils.objectHasProperty(error, 'toJSON') ? error.toJSON() : null,
      }
    });
    if (Logging.getTraceConfiguration().traceEgressHttp) {
      if (error.response?.config['performanceID']) {
        let executionDurationMillis: number;
        let sizeOfResponseDataKB = 0;
        if (error.response?.config['timestamp']) {
          executionDurationMillis = (new Date().getTime() - error.response?.config['timestamp'].getTime());
        }
        if (error.response?.data) {
          sizeOfResponseDataKB = Utils.truncTo(
            Utils.createDecimal(sizeof(error.response?.data)).div(1024).toNumber(), 2);
        }
      }
    }
  }

  public static async logException(exception: Error, action: ServerAction,
    module: string, method: string, user?: UserToken | User | string): Promise<void> {
    if (exception instanceof AppAuthError) {
      await Logging.logActionAppAuthException(action, exception);
    } else if (exception instanceof AppError) {
      await Logging.logActionAppException(action, exception);
    } else if (exception instanceof BackendError) {
      await Logging.logActionBackendException(action, exception);
    } else {
      await Logging.logError(
        Logging.buildLogError(action, module, method, user, exception));
    }
  }

  // Used to log exception in catch(...) only
  public static async logActionExceptionMessage(action: ServerAction, exception: Error, detailedMessages = {}): Promise<void> {
    if (exception instanceof AppError) {
      await Logging.logActionAppException(action, exception, detailedMessages);
    } else if (exception instanceof BackendError) {
      await Logging.logActionBackendException(action, exception, detailedMessages);
    } else if (exception instanceof AppAuthError) {
      await Logging.logActionAppAuthException(action, exception, detailedMessages);
    } else {
      await Logging.logActionException(action, exception, detailedMessages);
    }
  }

  // Used to log exception in catch(...) only
  public static async logActionExceptionMessageAndSendResponse(action: ServerAction, exception: Error,
    req: Request, res: Response, next: NextFunction): Promise<void> {
    // Clear password
    if (action === ServerAction.LOGIN && req.body.password) {
      req.body.password = '####';
    }
    if (exception instanceof AppError) {
      await Logging.logActionAppException(action, exception);
    } else if (exception instanceof BackendError) {
      await Logging.logActionBackendException(action, exception);
    } else if (exception instanceof AppAuthError) {
      await Logging.logActionAppAuthException(action, exception);
    } else {
      await Logging.logActionException(action, exception);
    }
    // Send error
    if (!res.headersSent) {
      const errorCode = exception['params'] && exception['params']['errorCode'] ?
        exception['params']['errorCode'] : HTTPError.GENERAL_ERROR;
      res.status(errorCode)
        .send({
          errorCode,
          errorMessage: exception.message,
          errorDetailedMessage: exception['params'] ? exception['params']['detailedMessages'] : null,
        });
    }
    next();
  }

  public static logPromiseError(error): void {
    Logging.logError({
      action: ServerAction.UNKNOWN_ACTION,
      module: MODULE_NAME, method: 'logPromiseError',
      message: 'Unexpected error in floating promise',
      detailedMessages: { error: error.stack }
    }).catch(() => { /* Intentional */ });
  }

  private static async logActionException(action: ServerAction, exception: any, detailedMessages = {}): Promise<void> {
    await Logging.logError({
      user: exception.user,
      module: exception.module,
      method: exception.method,
      action: action,
      message: exception.message,
      detailedMessages: { error: exception.stack, ...detailedMessages }
    });
  }

  private static async logActionAppException(action: ServerAction, exception: AppError, detailedMessages = {}): Promise<void> {
    Utils.handleExceptionDetailedMessages(exception);
    await Logging.logError({
      user: exception.params.user,
      actionOnUser: exception.params.actionOnUser,
      module: exception.params.module,
      method: exception.params.method,
      action: action,
      message: exception.message,
      detailedMessages: {
        ...exception.params.detailedMessages,
        ...detailedMessages
      }
    });
  }

  private static async logActionBackendException(action: ServerAction, exception: BackendError, detailedMessages = {}): Promise<void> {
    Utils.handleExceptionDetailedMessages(exception);
    await Logging.logError({
      module: exception.params.module,
      method: exception.params.method,
      action: action,
      message: exception.message,
      user: exception.params.user,
      actionOnUser: exception.params.actionOnUser,
      detailedMessages: {
        ...exception.params.detailedMessages,
        ...detailedMessages
      }
    });
  }

  // Used to check URL params (not in catch)
  private static async logActionAppAuthException(action: ServerAction, exception: AppAuthError, detailedMessages = {}): Promise<void> {
    Utils.handleExceptionDetailedMessages(exception);
    await Logging.logError({
      user: exception.params.user,
      actionOnUser: exception.params.actionOnUser,
      module: exception.params.module,
      method: exception.params.method,
      action: action,
      message: exception.message,
      detailedMessages: {
        ...exception.params.detailedMessages,
        ...detailedMessages
      }
    });
  }

  // Used to check URL params (not in catch)
  private static format(detailedMessage: any): string {
    // JSON?
    if (typeof detailedMessage === 'object') {
      try {
        // Check that every detailedMessages is parsed
        return JSON.stringify(detailedMessage, null, ' ');
      } catch (err) {
        return detailedMessage;
      }
    }
  }

  private static async log(log: Log): Promise<string> {
    // Check Log Level
    const logConfig = Logging.getConfiguration();
    // Default Log Level
    const logLevelAsString = logConfig.logLevel ? logConfig.logLevel : 'D';
    const logLevel = logLevelAsString as LogLevel;
    // Log Level
    switch (logLevel) {
      // No log at all
      case LogLevel.NONE:
        return;
      // Keep all log messages just filter out DEBUG
      case LogLevel.INFO:
        if (log.level === LogLevel.DEBUG) {
          return;
        }
        break;
      // Keep up to warning filter out debug
      case LogLevel.WARNING:
        if (log.level === LogLevel.INFO || log.level === LogLevel.DEBUG) {
          return;
        }
        break;
      // Keep up to error filter out debug
      case LogLevel.ERROR:
        if (log.level === LogLevel.INFO || log.level === LogLevel.WARNING || log.level === LogLevel.DEBUG) {
          return;
        }
        break;
      // Keep ALL
      case LogLevel.DEBUG:
      default:
        break;
    }
    // Timestamp
    log.timestamp = new Date();
    // Host
    log.host = Utils.getHostName();
    if (log.detailedMessages) {
      // Anonymize message
      if (!Utils.isDevelopmentEnv() && log.action !== ServerAction.UNKNOWN_ACTION) {
        log.detailedMessages = Utils.cloneObject(log.detailedMessages);
        log.detailedMessages = await Logging.anonymizeSensitiveData(log.detailedMessages);
      }
      // Array?
      if (!Array.isArray(log.detailedMessages)) {
        log.detailedMessages = [log.detailedMessages];
      }
      // Format
      log.detailedMessages = Logging.format(log.detailedMessages);
    }

    // Save
    return LogStorage.saveLog(log);
  }

  private static async anonymizeSensitiveData(message: any): Promise<any> {
    if (!message || typeof message === 'number' || typeof message === 'bigint' || typeof message === 'symbol' || Utils.isBoolean(message) || typeof message === 'function') {
      return message;
    }
    // If the message is a string
    if (typeof message === 'string') {
      // Check if it is a query string
      const dataParts: string[] = message.split('&');
      if (dataParts.length > 1) {
        for (let i = 0; i < dataParts.length; i++) {
          const dataPart = dataParts[i];
          let queryParamKey = dataPart.split('=')[0];
          const queryParamKeyParts = queryParamKey.split('?');
          queryParamKey = queryParamKeyParts.length > 1 ? queryParamKeyParts[1] : queryParamKeyParts[0];
          for (const sensitiveData of Constants.SENSITIVE_DATA) {
            if (queryParamKey.toLowerCase().startsWith(sensitiveData.toLocaleLowerCase())) {
              // Find position of sensitive data
              const posSensitiveData = dataPart.toLowerCase().search(sensitiveData.toLowerCase());
              // Anonymize each query string part
              dataParts[i] = dataPart.substring(0, posSensitiveData + sensitiveData.length + 1) + Constants.ANONYMIZED_VALUE;
            }
          }
        }
        message = dataParts.join('&');
        return message;
      }
      // Check if the message is a string which contains sensitive data
      for (const sensitiveData of Constants.SENSITIVE_DATA) {
        if (message.toLowerCase().indexOf(sensitiveData.toLowerCase()) !== -1) {
          // Anonymize the message
          return Constants.ANONYMIZED_VALUE;
        }
      }
      return message;
    }
    // If the message is an array, apply the anonymizeSensitiveData function for each item
    if (Array.isArray(message)) {
      const anonymizedMessage = [];
      for (const item of message) {
        anonymizedMessage.push(await Logging.anonymizeSensitiveData(item));
      }
      return anonymizedMessage;
    }
    // If the message is an object
    if (typeof message === 'object') {
      for (const key of Object.keys(message)) {
        // Ignore
        if (Constants.EXCEPTION_JSON_KEYS_IN_SENSITIVE_DATA.includes(key)) {
          continue;
        }
        if (Constants.SENSITIVE_DATA.filter((sensitiveData) => key.toLowerCase() === sensitiveData.toLowerCase()).length > 0) {
          // If the key indicates sensitive data, anonymize the value independently of the type to guarantee that the whole object is protected
          message[key] = Constants.ANONYMIZED_VALUE;
        } else { // Otherwise, apply the anonymizeSensitiveData function
          message[key] = await Logging.anonymizeSensitiveData(message[key]);
        }
      }
      return message;
    }
    await Logging.logError({
      module: MODULE_NAME,
      method: 'anonymizeSensitiveData',
      action: ServerAction.LOG,
      message: 'No matching object type for log message anonymisation',
      detailedMessages: { message }
    });
    return null;
  }

  private static buildLogError(action: ServerAction, module: string,
    method: string, user: UserToken | User | string, error: any): Log {
    if (error.params) {
      return {
        user: user,
        actionOnUser: error.params.actionOnUser,
        module: module, method: method,
        action: action,
        message: error.message,
        detailedMessages: {
          details: error.params.detailedMessages,
          error: error.stack
        }
      };
    }
    return {
      user: user,
      actionOnUser: error.actionOnUser,
      module: module, method: method,
      action: action,
      message: error.message,
      detailedMessages: {
        details: error.detailedMessages,
        stack: error.stack
      }
    };
  }
}
