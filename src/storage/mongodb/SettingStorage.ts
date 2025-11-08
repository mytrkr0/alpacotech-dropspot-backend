
import global, { DatabaseCount, FilterParams } from '../../types/GlobalType';

import BackendError from '../../exception/BackendError';
import Constants from '../../utils/Constants';
import DatabaseUtils from './DatabaseUtils';
import DbParams from '../../types/database/DbParams';
import Logging from '../../utils/Logging';
import { ObjectId } from 'mongodb';
import { SettingDBDataResult } from '../../types/DataResult';
import Utils from '../../utils/Utils';
import { SettingDB, CryptoSettings, SettingIdentifier, CryptoSetting, CryptoSettingsType } from '../../types/Setting';


const MODULE_NAME = 'SettingStorage';

export default class SettingStorage {
  public static async getSetting(id: string = Constants.UNKNOWN_OBJECT_ID, projectFields?: string[]): Promise<SettingDB> {
    const settingMDB = await SettingStorage.getSettings(
      { settingID: id },
      Constants.DB_PARAMS_SINGLE_RECORD, projectFields);
    return settingMDB.count === 1 ? settingMDB.result[0] : null;
  }

  public static async getSettingByIdentifier(identifier: string = Constants.UNKNOWN_STRING_ID, projectFields?: string[]): Promise<SettingDB> {
    const settingsMDB = await SettingStorage.getSettings(
      { identifier: identifier },
      Constants.DB_PARAMS_SINGLE_RECORD, projectFields);
    return settingsMDB.count === 1 ? settingsMDB.result[0] : null;
  }

  public static async saveSettings(settingToSave: Partial<SettingDB>): Promise<string> {
    const startTime = Logging.traceDatabaseRequestStart();
    // Check if ID is provided
    if (!settingToSave.id && !settingToSave.identifier) {
      // ID must be provided!
      throw new BackendError({
        module: MODULE_NAME,
        method: 'saveSetting',
        message: 'Setting has no ID and no Identifier'
      });
    }
    const settingFilter: any = {};
    // Build Request
    if (settingToSave.id) {
      settingFilter._id = DatabaseUtils.convertToObjectID(settingToSave.id);
    } else {
      settingFilter._id = new ObjectId();
    }
    // Properties to save
    const settingMDB = {
      _id: settingFilter._id,
      identifier: settingToSave.identifier,
      content: settingToSave.content,
      sensitiveData: settingToSave.sensitiveData,
      backupSensitiveData: settingToSave.backupSensitiveData
    };
    DatabaseUtils.addLastChangedCreatedProps(settingMDB, settingToSave);
    // Modify
    await global.database.getCollection<any>('settings').findOneAndUpdate(
      settingFilter,
      { $set: settingMDB },
      { upsert: true, returnDocument: 'after' });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveSettings', startTime, settingMDB);
    // Create
    return settingFilter._id.toString();
  }

  public static async getCryptoSettings(): Promise<CryptoSettings> {
    // Get the Crypto Key settings
    const settings = await SettingStorage.getSettings(
      { identifier: SettingIdentifier.CRYPTO },
      Constants.DB_PARAMS_MAX_LIMIT);
    if (settings.count > 0) {
      const cryptoSetting = {
        key: settings.result[0].content.crypto.key,
        keyProperties: {
          blockCypher: settings.result[0].content.crypto.keyProperties.blockCypher,
          blockSize: settings.result[0].content.crypto.keyProperties.blockSize,
          operationMode: settings.result[0].content.crypto.keyProperties.operationMode,
        },
        migrationToBeDone: settings.result[0].content.crypto.migrationToBeDone
      } as CryptoSetting;
      if (settings.result[0].content.crypto.formerKey) {
        cryptoSetting.formerKey = settings.result[0].content.crypto.formerKey;
        cryptoSetting.formerKeyProperties = {
          blockCypher: settings.result[0].content.crypto.formerKeyProperties?.blockCypher,
          blockSize: settings.result[0].content.crypto.formerKeyProperties?.blockSize,
          operationMode: settings.result[0].content.crypto.formerKeyProperties?.operationMode,
        };
      }
      return {
        id: settings.result[0].id,
        identifier: SettingIdentifier.CRYPTO,
        type: CryptoSettingsType.CRYPTO,
        crypto: cryptoSetting
      };
    }
  }

  public static async getSettings(
    params: { identifier?: string; settingID?: string, dateFrom?: Date, dateTo?: Date },
    dbParams: DbParams, projectFields?: string[]): Promise<SettingDBDataResult> {
    const startTime = Logging.traceDatabaseRequestStart();
    // Clone before updating the values
    dbParams = Utils.cloneObject(dbParams);
    // Check Limit
    dbParams.limit = Utils.checkRecordLimit(dbParams.limit);
    // Check Skip
    dbParams.skip = Utils.checkRecordSkip(dbParams.skip);
    // Set the filters
    const filters: FilterParams = {};
    // Source?
    if (params.settingID) {
      filters._id = DatabaseUtils.convertToObjectID(params.settingID);
    }
    // Identifier
    if (params.identifier) {
      filters.identifier = params.identifier;
    }
    // Create Aggregation
    const aggregation = [];
    // Filters
    if (filters) {
      aggregation.push({
        $match: filters
      });
    }
    // Count Records
    const settingsCountMDB = await global.database.getCollection<any>('settings')
      .aggregate([...aggregation, { $count: 'count' }], DatabaseUtils.buildAggregateOptions())
      .toArray() as DatabaseCount[];
    // Add Created By / Last Changed By
    DatabaseUtils.pushCreatedLastChangedInAggregation(aggregation);
    // Rename ID
    DatabaseUtils.pushRenameDatabaseID(aggregation);
    // Sort
    if (!dbParams.sort) {
      dbParams.sort = { identifier: 1 };
    }
    aggregation.push({
      $sort: dbParams.sort
    });
    // Skip
    aggregation.push({
      $skip: dbParams.skip
    });
    // Limit
    aggregation.push({
      $limit: dbParams.limit
    });
    // Project
    DatabaseUtils.projectFields(aggregation, projectFields);
    // Read DB
    const settingsMDB = await global.database.getCollection<any>('settings')
      .aggregate<any>(aggregation, DatabaseUtils.buildAggregateOptions())
      .toArray() as SettingDB[];
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getSettings', startTime, aggregation, settingsMDB);
    return {
      count: (settingsCountMDB.length > 0 ? settingsCountMDB[0].count : 0),
      result: settingsMDB
    };
  }

  public static async deleteSetting(id: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();
    // Delete Component
    await global.database.getCollection<any>('settings')
      .findOneAndDelete({ '_id': DatabaseUtils.convertToObjectID(id) });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'deleteSetting', startTime, { id });
  }

  public static async saveCryptoSettings(cryptoSettingsToSave: CryptoSettings): Promise<void> {
    // Build internal structure
    const settingsToSave = {
      id: cryptoSettingsToSave.id,
      identifier: SettingIdentifier.CRYPTO,
      lastChangedOn: new Date(),
      content: {
        type: CryptoSettingsType.CRYPTO,
        crypto: cryptoSettingsToSave.crypto
      },
    } as SettingDB;
    // Save
    await SettingStorage.saveSettings(settingsToSave);
  }


}
