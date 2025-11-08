
import User, { UserRole, UserStatus } from '../types/User';
import crypto, { CipherGCMTypes, randomUUID } from 'crypto';
import global, { EntityData } from '../types/GlobalType';


import AppAuthError from '../exception/AppAuthError';
import AppError from '../exception/AppError';
import { AxiosError } from 'axios';
import BackendError from '../exception/BackendError';
import Configuration from './Configuration';
import Constants from './Constants';
import { Decimal } from 'decimal.js';
import { Promise } from 'bluebird';
import { Request } from 'express';
import { ServerAction } from '../types/Server';

import UserToken from '../types/UserToken';

import _ from 'lodash';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import http from 'http';
import moment from 'moment';
import { customAlphabet, nanoid } from 'nanoid';
import os from 'os';
import passwordGenerator from 'password-generator';
import path from 'path';
import tzlookup from 'tz-lookup';
import validator from 'validator';
import { CryptoKeyProperties } from '../types/Setting';

const MODULE_NAME = 'Utils';

export default class Utils {
  public static removeCanPropertiesWithFalseValue(entityData: EntityData): void {
    if (entityData) {
      for (const entityDataKey in entityData) {
        if (entityDataKey.startsWith('can') && !entityData[entityDataKey]) {
          delete entityData[entityDataKey];
        }
      }
    }
  }

  public static convertBufferArrayToString(data: ArrayBuffer): string {
    if (!data) {
      return null;
    }
    if (data.byteLength === 0) {
      return '';
    }
    return Buffer.from(data).toString();
  }


  public static handleAxiosError(axiosError: AxiosError, urlRequest: string, action: ServerAction, module: string, method: string): void {
    // Handle Error outside 2xx range
    if (axiosError.response) {
      throw new BackendError({
        action, module, method,
        message: `HTTP Error '${axiosError.response.status}' while processing the URL '${urlRequest}'`,
      });
    }
    throw new BackendError({
      action, module, method,
      message: `HTTP error while processing the URL '${urlRequest}'`,
    });
  }

  public static async executePromiseWithTimeout<T>(timeoutMs: number, promise: Promise<T>, failureMessage: string): Promise<T> {
    let timeoutHandle: NodeJS.Timeout;
    const timeoutPromise = new Promise<never>((resolve, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error(failureMessage)), timeoutMs);
    });
    return Promise.race([
      promise,
      timeoutPromise,
    ]).finally(() => {
      clearTimeout(timeoutHandle);
    });
  }

  public static async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public static areObjectPropertiesEqual(objCmp1: any = {}, objCmp2: any = {}, key: string): boolean {
    return _.isEqual(objCmp1[key], objCmp2[key]);
  }

  public static computeTimeDurationSecs(timeStart: number): number {
    return Utils.createDecimal(Date.now()).minus(timeStart).div(1000).toNumber();
  }

  public static computeTimeDurationMins(timeStart: number): number {
    return Utils.createDecimal(Date.now()).minus(timeStart).div(60 * 1000).toNumber();
  }

  public static computeTimeDurationHours(timeStart: number): number {
    return Utils.createDecimal(Date.now()).minus(timeStart).div(60 * 60 * 1000).toNumber();
  }

  public static computeTimeDurationDays(timeStart: number): number {
    return Utils.createDecimal(Date.now()).minus(timeStart).div(24 * 60 * 60 * 1000).toNumber();
  }

  public static objectHasProperty(obj: any, key: string): boolean {
    return _.has(obj, key);
  }

  public static isBoolean(obj: any): boolean {
    return typeof obj === 'boolean';
  }

  public static generateUUID(): string {
    return randomUUID();
  }

  public static generateShortID(): string {
    return nanoid();
  }

  public static generateShortNonUniqueID(length = 5): string {
    return nanoid(length);
  }

  public static last5Chars(data: string): string {
    if (!data || data.length <= 5) {
      return data;
    }
    return data.slice(data.length - 5, data.length);
  }

  public static generateTagID(size = 8): string {
    return [...Array(size)].map(() => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();
  }

  public static isIterable(obj: any): boolean {
    if (obj) {
      return typeof obj[Symbol.iterator] === 'function';
    }
    return false;
  }

  public static isUndefined(obj: any): boolean {
    return typeof obj === 'undefined';
  }

  public static isNullOrUndefined(obj: any): boolean {
    // eslint-disable-next-line no-eq-null, eqeqeq
    return obj == null;
  }

  public static objectAllPropertiesAreEqual(doc1: Record<string, any>, doc2: Record<string, any>, properties: string[]): boolean {
    for (const property of properties) {
      if ((doc1[property] !== doc2[property] && (!Utils.isNullOrUndefined(doc1[property]) || !Utils.isNullOrUndefined(doc2[property])))) {
        return false;
      }
    }
    return true;
  }

  public static getLanguageFromLocale(locale: string): string {
    let language = Constants.DEFAULT_LANGUAGE;
    // Get the language
    if (locale && locale.length >= 2) {
      language = locale.substring(0, 2);
    }
    return language;
  }

  public static getLocaleFromLanguage(language: string): string {
    if (language === 'tr') {
      return 'tr_TR';
    } else if (language === 'fr') {
      return 'fr_FR';
    } else if (language === 'es') {
      return 'es_ES';
    } else if (language === 'de') {
      return 'de_DE';
    } else if (language === 'pt') {
      return 'pt_PT';
    } else if (language === 'it') {
      return 'it_IT';
    } else if (language === 'cz') {
      return 'cz_CZ';
    }
    return Constants.DEFAULT_LOCALE;
  }

  public static convertLocaleForCurrency(locale: string): string {
    return locale.replace('_', '-');
  }


  public static convertToBoolean(value: any): boolean {
    let result = false;
    // Check boolean
    if (value) {
      // Check the type
      if (Utils.isBoolean(value)) {
        // Already a boolean
        result = value;
      } else {
        // Convert
        result = (value === 'true');
      }
    }
    return result;
  }

  public static convertToDate(value: any): Date {
    if (!value) {
      return null;
    }
    // Check Type
    if (!(value instanceof Date)) {
      return new Date(value);
    }
    return value;
  }

  public static replaceSpecialCharsInCSVValueParam(value: string): string {
    return value ? value.replace(/\n/g, '') : '';
  }

  public static isEmptyJSon(document: any): boolean {
    // Empty?
    if (!document) {
      return true;
    }
    // Check type
    if (typeof document !== 'object') {
      return true;
    }
    return Object.keys(document).length === 0;
  }

  public static removeExtraEmptyLines(tab: string[]): void {
    // Start from the end
    for (let i = tab.length - 1; i > 0; i--) {
      // Two consecutive empty lines?
      if (tab[i].length === 0 && tab[i - 1].length === 0) {
        // Remove the last one
        tab.splice(i, 1);
      }
      // Check last line
      if (i === 1 && tab[i - 1].length === 0) {
        // Remove the first one
        tab.splice(i - 1, 1);
      }
    }
  }

  public static convertToInt(value: any): number {
    let changedValue: number = value;
    if (!value) {
      return 0;
    }
    if (Number.isSafeInteger(value)) {
      return value;
    }
    if (typeof value === 'string') {
      // Create Object
      changedValue = parseInt(value);
    }
    return changedValue;
  }

  public static convertToFloat(value: any): number {
    let changedValue: number = value;
    if (!value) {
      return 0;
    }
    if (typeof value === 'string') {
      // Create Object
      changedValue = parseFloat(value);
    }
    // Fix float
    return changedValue;
  }

  public static createDecimal(value: Decimal.Value): Decimal {
    if (Utils.isNullOrUndefined(value)) {
      value = 0;
    }
    if (value instanceof Decimal) {
      return value;
    }
    // --------------------------------------------------------------------------------------------
    // Decimals are serialized as object in the DB
    // The Decimal constructor is able to deserialized these Decimal representations.
    // However the type declaration does not expose this constructor - so we need to explicit cast
    // --------------------------------------------------------------------------------------------
    return new Decimal(value as Decimal.Value);
  }

  public static isEmptyArray(array: any): boolean {
    if (!array) {
      return true;
    }
    if (Array.isArray(array) && array.length > 0) {
      return false;
    }
    return true;
  }

  public static isEmptyObject(obj: any): boolean {
    return !Object.keys(obj).length;
  }

  public static isNullOrEmptyString(str: string): boolean {
    return str ? str.length === 0 : true;
  }

  public static findDuplicatesInArray(arr: any[]): any[] {
    const sorted_arr = arr.slice().sort();
    const results: any[] = [];
    for (let i = 0; i < sorted_arr.length - 1; i++) {
      if (_.isEqual(sorted_arr[i + 1], sorted_arr[i])) {
        results.push(sorted_arr[i]);
      }
    }
    return results;
  }

  public static buildUserFullName(user: User | UserToken, withID = true, withEmail = false): string {
    let fullName: string;
    if (!user || !user.name) {
      return '-';
    }
    if (user.name && user.surname) {
      fullName = `${user.name} ${user.surname}`;
    } else {
      fullName = user.name;
    }
    if (withID && user.id) {
      fullName += ` (${user.id})`;
    }
    if (withEmail && user.email) {
      fullName += ` ${user.email}`;
    }
    return fullName;
  }

  // Save the users in file
  public static saveFile(filename: string, content: string): void {
    // Save
    fs.writeFileSync(path.join(__dirname, filename), content, 'utf8');
  }

  public static getRandomInt(max: number, min = 0): number {
    if (min) {
      return Math.floor(Math.random() * (max - min + 1) + min);
    }
    return Math.floor(Math.random() * max + 1);
  }

  public static getRandomIntSafe(): number {
    return Utils.getRandomInt(2147483648); // INT32 (signed: issue in Schneider)
  }

  public static buildRestServerURL(withPort = true): string {
    const centralSystemRestServer = Configuration.getCentralSystemRestServerConfig();
    if (withPort) {
      return `${centralSystemRestServer.protocol}://${centralSystemRestServer.host}:${centralSystemRestServer.port}`;
    }
    return `${centralSystemRestServer.protocol}://${centralSystemRestServer.host}`;
  }

  public static buildEvseURL(subdomain: string = null): string {
    const centralSystemFrontEndConfig = Configuration.getCentralSystemFrontEndConfig();
    if (subdomain) {
      return `${centralSystemFrontEndConfig.protocol}://${subdomain}.${centralSystemFrontEndConfig.host}:${centralSystemFrontEndConfig.port}`;
    }
    return `${centralSystemFrontEndConfig.protocol}://${centralSystemFrontEndConfig.host}:${centralSystemFrontEndConfig.port}`;
  }


  public static getRequestIP(request: http.IncomingMessage | Partial<Request>): string | string[] {
    if (request['ip']) {
      return request['ip'];
    } else if (request.headers['x-forwarded-for']) {
      return request.headers['x-forwarded-for'];
    } else if (request.connection.remoteAddress) {
      return request.connection.remoteAddress;
    } else if (request.headers.host) {
      const host = request.headers.host.split(':', 2);
      const ip = host[0];
      return ip;
    }
  }

  public static checkRecordLimit(recordLimit: number | string): number {
    // String?
    if (typeof recordLimit === 'string') {
      recordLimit = Utils.convertToInt(recordLimit);
    }
    // Not provided?
    if (isNaN(recordLimit) || recordLimit < 0 || recordLimit === 0) {
      recordLimit = Constants.DB_RECORD_COUNT_DEFAULT;
    }
    // Check max
    if (recordLimit > Number.MAX_SAFE_INTEGER) {
      recordLimit = Number.MAX_SAFE_INTEGER;
    }
    return recordLimit;
  }

  public static roundTo(value: Decimal.Value, scale: number): number {
    const roundPower = Math.pow(10, scale);
    return Utils.createDecimal(value).mul(roundPower).round().div(roundPower).toNumber();
  }

  public static minValue(value1: number, value2: number): number {
    return Decimal.min(value1, value2).toNumber();
  }

  public static truncTo(value: Decimal.Value, scale: number): number {
    const truncPower = Math.pow(10, scale);
    return Utils.createDecimal(value).mul(truncPower).trunc().div(truncPower).toNumber();
  }

  public static firstLetterInUpperCase(value: string): string {
    return value[0].toUpperCase() + value.substring(1);
  }

  public static firstLetterInLowerCase(value: string): string {
    return value[0].toLowerCase() + value.substring(1);
  }

  public static cloneObject<T>(object: T): T {
    if (Utils.isNullOrUndefined(object)) {
      return object;
    }
    return _.cloneDeep(object);
  }

  public static checkRecordSkip(recordSkip: number | string): number {
    // String?
    if (typeof recordSkip === 'string') {
      recordSkip = Utils.convertToInt(recordSkip);
    }
    // Not provided?
    if (isNaN(recordSkip) || recordSkip < 0) {
      // Default
      recordSkip = 0;
    }
    return recordSkip;
  }

  public static generateToken(email: string): string {
    return Utils.hash(`${crypto.randomBytes(256).toString('hex')}}~${new Date().toISOString()}~${email}`);
  }

  public static getRoleNameFromRoleID(roleID: string): string {
    switch (roleID) {
      case UserRole.BASIC:
        return 'Basic';
      case UserRole.DEMO:
        return 'Demo';
      case UserRole.ADMIN:
        return 'Admin';
      case UserRole.SUPER_ADMIN:
        return 'Super Admin';
      default:
        return 'Unknown';
    }
  }

  public static async hashPasswordBcrypt(password: string): Promise<string> {
    return new Promise((fulfill, reject) => {
      // Generate a salt with 15 rounds
      bcrypt.genSalt(10, (error, salt) => {
        // Hash
        bcrypt.hash(password, salt, (err, hash) => {
          // Error?
          if (err) {
            reject(err);
          } else {
            fulfill(hash);
          }
        });
      });
    });
  }

  public static async checkPasswordBCrypt(password: string, hash: string): Promise<boolean> {
    return new Promise((fulfill, reject) => {
      // Compare
      bcrypt.compare(password, hash, (err, match) => {
        // Error?
        if (err) {
          reject(err);
        } else {
          fulfill(match);
        }
      });
    });
  }

  public static hasValidGpsCoordinates(coordinates: number[]): boolean {
    // Check if GPs are available
    if (!Utils.isEmptyArray(coordinates) && coordinates.length === 2 && coordinates[0] && coordinates[1]) {
      // Check Longitude & Latitude
      if (validator.isLatLong(coordinates[1].toString() + ',' + coordinates[0].toString())) {
        return true;
      }
    }
    return false;
  }

  public static generatePassword(): string {
    let password = '';
    const randomLength = Utils.getRandomInt(Constants.PWD_MAX_LENGTH, Constants.PWD_MIN_LENGTH);
    while (!Utils.isPasswordValid(password)) {
      // eslint-disable-next-line no-useless-escape
      password = passwordGenerator(randomLength, false, /[\w\d!#\$%\^&\*\.\?\-]/);
    }
    return password;
  }

  public static getStatusDescription(status: string): string {
    switch (status) {
      case UserStatus.PENDING:
        return 'Pending';
      case UserStatus.LOCKED:
        return 'Locked';
      case UserStatus.BLOCKED:
        return 'Blocked';
      case UserStatus.ACTIVE:
        return 'Active';
      case UserStatus.INACTIVE:
        return 'Inactive';
      default:
        return 'Unknown';
    }
  }

  public static hashPassword(password: string): string {
    return Utils.hash(password);
  }

  public static isValidDate(date: any): boolean {
    return moment(date).isValid();
  }

  public static isDevelopmentEnv(): boolean {
    return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'development-build';
  }

  public static isProductionEnv(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  public static isTestEnv(): boolean {
    return process.env.NODE_ENV === 'test';
  }

  public static getTimezone(coordinates: number[]): string {
    if (coordinates && coordinates.length === 2) {
      return tzlookup(coordinates[1], coordinates[0]);
    }
    return null;
  }

  public static isHexString(hexValue: string): boolean {
    // eslint-disable-next-line no-useless-escape
    return /^[0-9A-Fa-f]*$/i.test(hexValue);
  }

  public static isPasswordValid(password: string): boolean {
    return /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!#@:;,%&=_<>\/'\$\^\*\.\?\-\+\(\)])(?=.{8,})/.test(password);
  }

  public static isPhoneValid(phone: string): boolean {
    return /^\+?([0-9] ?){9,14}[0-9]$/.test(phone);
  }

  public static isUserEmailValid(email: string): boolean {
    return validator.isEmail(email);
  }

  public static parseConfigCryptoAlgorithm(algo: string): CryptoKeyProperties {
    const [blockCypher, blockSize, operationMode] = algo.split('-');
    return {
      blockCypher: blockCypher,
      blockSize: Utils.convertToInt(blockSize),
      operationMode: operationMode
    };
  }

  public static buildCryptoAlgorithm(keyProperties: CryptoKeyProperties): string | CipherGCMTypes {
    return `${keyProperties.blockCypher}-${keyProperties.blockSize}-${keyProperties.operationMode}`;
  }

  public static generateRandomKey(keyProperties: CryptoKeyProperties): string {
    // Ensure the key's number of characters is always keyProperties.blockSize / 8
    const keyLength = keyProperties.blockSize / 8;
    return crypto.randomBytes(keyLength).toString('base64').slice(0, keyLength);
  }

  public static getDefaultKeyProperties(): CryptoKeyProperties {
    return {
      blockCypher: 'aes',
      blockSize: 256,
      operationMode: 'gcm'
    };
  }

  public static getAxiosActionFromURL(url: string): ServerAction {
    if (!url) {
      return ServerAction.HTTP_REQUEST;
    }
    // Recaptcha
    if (url.includes('recaptcha')) {
      return ServerAction.RECAPTCHA_REQUEST;
    }

    return ServerAction.HTTP_REQUEST;
  }

  public static getHostName(): string {
    // K8s
    if (process.env.POD_NAME) {
      return process.env.POD_NAME;
    }
    return os.hostname();
  }

  public static getHostIP(): string {
    // K8s
    if (process.env.POD_IP) {
      return process.env.POD_IP;
    }
    // AWS
    const hostname = Utils.getHostName();
    if (hostname.startsWith('ip-')) {
      const hostnameParts = hostname.split('-');
      if (hostnameParts.length > 4) {
        const lastIPDigit = hostnameParts[4].split('.')[0];
        return `${hostnameParts[1]}.${hostnameParts[2]}.${hostnameParts[3]}.${lastIPDigit}`;
      }
    }
  }

  public static escapeCsvValue(value: any): string {
    // add double quote start and end
    // replace double quotes inside value to double double quotes to display double quote correctly in csv editor
    return typeof value === 'string' ? '"' + value.replace(/"/g, '""') + '"' : value;
  }

  // when importing values
  public static unescapeCsvValue(value: any): void {
    // double quotes are handle by csvToJson
  }

  public static async sanitizeCSVExport(data: any): Promise<any> {
    if (!data || typeof data === 'number' || typeof data === 'bigint' || typeof data === 'symbol' || Utils.isBoolean(data) || typeof data === 'function') {
      return data;
    }
    // If the data is a string and starts with the csv characters initiating the formula parsing, then escape
    if (typeof data === 'string') {
      if (!Utils.isNullOrEmptyString(data)) {
        data = data.replace(Constants.CSV_CHARACTERS_TO_ESCAPE, Constants.CSV_ESCAPING_CHARACTER + data);
      }
      return data;
    }
    // If the data is an array, apply the sanitizeCSVExport function for each item
    if (Array.isArray(data)) {
      const sanitizedData = [];
      for (const item of data) {
        sanitizedData.push(await Utils.sanitizeCSVExport(item));
      }
      return sanitizedData;
    }
    // If the data is an object, apply the sanitizeCSVExport function for each attribute
    if (typeof data === 'object') {
      for (const key of Object.keys(data)) {
        data[key] = await Utils.sanitizeCSVExport(data[key]);
      }
      return data;
    }
    return null;
  }

  public static hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  public static handleExceptionDetailedMessages(exception: AppError | BackendError | AppAuthError): void {
    // Add Exception stack
    if (exception.params.detailedMessages) {
      // Error already provided (previous exception)
      if (exception.params.detailedMessages.error) {
        // Keep the previous exception
        exception.params.detailedMessages = {
          ...exception.params.detailedMessages,
          error: exception.stack,
          previous: {
            error: exception.params.detailedMessages.error
          }
        };
      } else {
        // Add error and keep detailed messages
        exception.params.detailedMessages = {
          ...exception.params.detailedMessages,
          error: exception.stack,
        };
      }
    } else {
      // Create detailed messages with Error stack
      exception.params.detailedMessages = {
        error: exception.stack,
      };
    }
  }

  public static removeSensibeDataFromEntity(extraFilters: Record<string, any>, entityData?: EntityData): void {
    // User data
    if (Utils.objectHasProperty(extraFilters, 'UserData') &&
      !Utils.isNullOrUndefined(extraFilters['UserData']) && extraFilters['UserData']) {
      Utils.deleteUserPropertiesFromEntity(entityData);
    }
  }

  public static generateClaimCode(): string {
    return customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 8)();
  }

  public static positiveHashCode(str: string): number {
    return this.hashCode(str) + 2147483647 + 1;
  }

  private static hashCode(s: string): number {
    let hash = 0, i = 0;
    const len = s.length;
    while (i < len) {
      hash = ((hash << 5) - hash + s.charCodeAt(i++)) << 0;
    }
    return hash;
  }

  private static deleteUserPropertiesFromEntity(entityData?: EntityData): void {
    Utils.deletePropertiesFromEntity(entityData, ['user', 'userID']);
  }

  private static deletePropertiesFromEntity(entityData?: EntityData, properties?: string[]): void {
    if (!Utils.isNullOrUndefined(entityData) && !Utils.isNullOrUndefined(properties)) {
      for (const propertyName of properties) {
        if (Utils.objectHasProperty(entityData, propertyName) && !Utils.isNullOrUndefined(entityData[propertyName])) {
          delete entityData[propertyName];
        }
      }
    }
  }
}
