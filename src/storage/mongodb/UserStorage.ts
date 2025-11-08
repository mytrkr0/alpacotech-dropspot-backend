import Constants from "../../utils/Constants";
import Logging from "../../utils/Logging";
import Utils from "../../utils/Utils";
import Eula from "../../types/Eula";
import global, { DatabaseCount, FilterParams, Image } from "../../types/GlobalType";
import DatabaseUtils from "./DatabaseUtils";
import { ObjectId } from "bson";
import moment from "moment";
import Mustache from "mustache";
import BackendError from "../../exception/BackendError";
import DbParams from "../../types/database/DbParams";
import { DataResult } from "../../types/DataResult";
import User, { UserStatus, UserRole } from "../../types/User";
import Configuration from "../../utils/Configuration";
import fs from "fs";

const MODULE_NAME = 'UserStorage';

export default class UserStorage {
  public static async getEndUserLicenseAgreement(language = 'en'): Promise<Eula> {
    const startTime = Logging.traceDatabaseRequestStart();
    let currentEulaHash: string;
    // Supported languages?
    if (!Constants.SUPPORTED_LANGUAGES.includes(language)) {
      // Default
      language = Constants.DEFAULT_LANGUAGE;
    }
    // Get current eula
    const currentEula = UserStorage.getEndUserLicenseAgreementFromFile(language);
    // Read DB
    const eulasMDB = await global.database.getCollection<any>('eulas')
      .find({ 'language': language })
      .sort({ 'version': -1 })
      .limit(1)
      .toArray() as Eula[];
    // Found?
    if (!Utils.isEmptyArray(eulasMDB)) {
      // Get
      const eulaMDB = eulasMDB[0];
      // Check if eula has changed
      currentEulaHash = Utils.hash(currentEula);
      if (currentEulaHash !== eulaMDB.hash) {
        // New Version
        const eula = {
          timestamp: new Date(),
          language: eulaMDB.language,
          version: eulaMDB.version + 1,
          text: currentEula,
          hash: currentEulaHash
        };
        // Create
        await global.database.getCollection<any>('eulas')
          .insertOne(eula);
        await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getEndUserLicenseAgreement', startTime, eula);
        return eula;
      }
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getEndUserLicenseAgreement', startTime, eulaMDB);
      return eulaMDB;
    }
    // Create default
    const eula = {
      timestamp: new Date(),
      language: language,
      version: 1,
      text: currentEula,
      hash: Utils.hash(currentEula)
    };
    // Create
    await global.database.getCollection<any>('eulas').insertOne(eula);
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getEndUserLicenseAgreement', startTime, eula);
    return eula;
  }


  public static async getUserByEmail(email: string = Constants.UNKNOWN_STRING_ID): Promise<User> {
    const userMDB = await UserStorage.getUsers({
      email: email,
    }, Constants.DB_PARAMS_SINGLE_RECORD);
    return userMDB.count === 1 ? userMDB.result[0] : null;
  }

  public static async getUserByPasswordResetHash(passwordResetHash: string = Constants.UNKNOWN_STRING_ID): Promise<User> {
    const userMDB = await UserStorage.getUsers({
      passwordResetHash: passwordResetHash
    }, Constants.DB_PARAMS_SINGLE_RECORD);
    return userMDB.count === 1 ? userMDB.result[0] : null;
  }

  public static async getUser(id: string = Constants.UNKNOWN_OBJECT_ID,
    params: { withImage?: boolean; siteIDs?: string[]; } = {}, projectFields?: string[]): Promise<User> {
    const userMDB = await UserStorage.getUsers({
      userIDs: [id],
      withImage: params.withImage,
    }, Constants.DB_PARAMS_SINGLE_RECORD, projectFields);
    return userMDB.count === 1 ? userMDB.result[0] : null;
  }

  public static async getUserImage(id: string): Promise<Image> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Read DB
    const userImageMDB = await global.database.getCollection<{ _id: ObjectId; image: string }>('userimages')
      .findOne({ _id: DatabaseUtils.convertToObjectID(id) });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getUserImage', startTime, { id }, userImageMDB);
    return {
      id: id, image: (userImageMDB ? userImageMDB.image : null)
    };
  }

  public static async saveUser(userToSave: User, saveImage = false): Promise<string> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Check if ID or email is provided
    if (!userToSave.id && !userToSave.email) {
      throw new BackendError({
        module: MODULE_NAME,
        method: 'saveUser',
        message: 'User has no ID and no Email'
      });
    }
    // Build Request
    const userFilter: any = {};
    if (userToSave.id) {
      userFilter._id = DatabaseUtils.convertToObjectID(userToSave.id);
    } else {
      userFilter.email = userToSave.email;
    }
    // Properties to save
    // eslint-disable-next-line prefer-const
    const userMDB: any = {
      _id: userToSave.id ? DatabaseUtils.convertToObjectID(userToSave.id) : new ObjectId(),
      name: userToSave.name,
      surname: userToSave.surname,
      email: userToSave.email.toLowerCase(),
      phone: userToSave.phone,
      mobile: userToSave.mobile,
      locale: userToSave.locale,
      iNumber: userToSave.iNumber,
    };
    // Check Created/Last Changed By
    DatabaseUtils.addLastChangedCreatedProps(userMDB, userToSave);
    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      userFilter,
      { $set: userMDB },
      { upsert: true, returnDocument: 'after' });
    // Delegate saving image as well if specified
    if (saveImage) {
      await UserStorage.saveUserImage(userMDB._id.toString(), userToSave.image);
    }
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUser', startTime, userMDB);
    return userMDB._id.toString();
  }

  public static async saveUserPassword(userID: string,
    params: {
      password?: string; passwordResetHash?: string; passwordWrongNbrTrials?: number;
      passwordBlockedUntil?: Date;
    }): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: params });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserPassword', startTime, { params });
  }

  public static async saveUserStatus(userID: string, status: UserStatus): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: { status } });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserStatus', startTime, { status });
  }


  public static async saveUserMobilePhone(userID: string,
    params: { mobile?: string; phone?: string; }): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: params });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserMobilePhone', startTime, params);
  }

  public static async saveUserRole(userID: string, role: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: { role } });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserRole', startTime, { role });
  }

  public static async saveUserEULA(userID: string,
    params: { eulaAcceptedHash: string; eulaAcceptedOn: Date; eulaAcceptedVersion: number }): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: params });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserEULA', startTime, params);
  }

  public static async saveUserAccountVerification(userID: string,
    params: { verificationToken?: string; verifiedAt?: Date }): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: params });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserAccountVerification', startTime, params);
  }


  public static async saveUserImage(userID: string, userImageToSave: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    if (!userID) {
      // ID must be provided!
      throw new BackendError({
        module: MODULE_NAME,
        method: 'saveUserImage',
        message: 'User Image has no ID'
      });
    }
    // Modify and return the modified document
    await global.database.getCollection<any>('userimages').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: { image: userImageToSave } },
      { upsert: true, returnDocument: 'after' });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserImage', startTime, userImageToSave);
  }

  public static async getUsers(
    params: {
      search?: string;
      userIDs?: string[];
      email?: string;
      passwordResetHash?: string;
      roles?: string[];
      statuses?: string[];
      withImage?: boolean;
      noLoginSince?: Date;

    },
    dbParams: DbParams, projectFields?: string[]): Promise<DataResult<User>> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Clone before updating the values
    dbParams = Utils.cloneObject(dbParams);
    // Check Limit
    dbParams.limit = Utils.checkRecordLimit(dbParams.limit);
    // Check Skip
    dbParams.skip = Utils.checkRecordSkip(dbParams.skip);
    const filters: FilterParams = {};
    // Create Aggregation
    const aggregation = [];
    // Filter
    if (params.search) {
      filters.$or = [
        { 'name': { $regex: params.search, $options: 'i' } },
        { 'surname': { $regex: params.search, $options: 'i' } },
        { 'email': { $regex: params.search, $options: 'i' } },
      ];
      if (DatabaseUtils.isObjectID(params.search)) {
        filters.$or.push({ '_id': DatabaseUtils.convertToObjectID(params.search) });
      }
    }
    // Users
    if (!Utils.isEmptyArray(params.userIDs)) {
      filters._id = { $in: params.userIDs.map((userID) => DatabaseUtils.convertToObjectID(userID)) };
    }

    // Email
    if (params.email) {
      filters.email = params.email;
    }
    // Password Reset Hash
    if (params.passwordResetHash) {
      filters.passwordResetHash = params.passwordResetHash;
    }
    // Role
    if (!Utils.isEmptyArray(params.roles)) {
      filters.role = { $in: params.roles };
    }
    // Status (Previously getUsersInError)
    if (!Utils.isEmptyArray(params.statuses)) {
      filters.status = { $in: params.statuses };
    }

    // Filter on last login to detect inactive user accounts
    if (params.noLoginSince && moment(params.noLoginSince).isValid()) {
      filters.eulaAcceptedOn = { $lte: params.noLoginSince };
      filters.role = UserRole.BASIC;
    }


    // Add filters
    aggregation.push({
      $match: filters
    });

    // Limit records?
    if (!dbParams.onlyRecordCount) {
      // Always limit the nbr of record to avoid perfs issues
      aggregation.push({ $limit: Constants.DB_RECORD_COUNT_CEIL });
    }
    // Count Records
    const usersCountMDB = await global.database.getCollection<any>('users')
      .aggregate([...aggregation, { $count: 'count' }], DatabaseUtils.buildAggregateOptions())
      .toArray() as DatabaseCount[];
    // Check if only the total count is requested
    if (dbParams.onlyRecordCount) {
      // Return only the count
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getUsers', startTime, usersCountMDB);
      return {
        count: (!Utils.isEmptyArray(usersCountMDB) ? usersCountMDB[0].count : 0),
        result: []
      };
    }
    // Remove the limit
    aggregation.pop();
    // Sort
    if (!dbParams.sort) {
      dbParams.sort = { status: -1, name: 1, surname: 1 };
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
    // Change ID
    DatabaseUtils.pushRenameDatabaseID(aggregation);
    // Add Created By / Last Changed By
    DatabaseUtils.pushCreatedLastChangedInAggregation(aggregation);
    // Project
    DatabaseUtils.projectFields(aggregation, projectFields);
    // Read DB
    const usersMDB = await global.database.getCollection<any>('users')
      .aggregate<any>(aggregation, DatabaseUtils.buildAggregateOptions())
      .toArray() as User[];
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getUsers', startTime, usersMDB);
    return {
      count: DatabaseUtils.getCountFromDatabaseCount(usersCountMDB[0]),
      result: usersMDB,
      projectFields: projectFields
    };
  }

  public static async deleteUser(id: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Delete User Image
    await global.database.getCollection<any>('userimages')
      .findOneAndDelete({ '_id': DatabaseUtils.convertToObjectID(id) });
    // Delete User
    await global.database.getCollection<any>('users')
      .findOneAndDelete({ '_id': DatabaseUtils.convertToObjectID(id) });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'deleteUser', startTime, { id });
  }

  // Alternative system of registering new users by badging should be found - for now, an empty user is created and saved.
  public static createNewUser(): Partial<User> {
    return {
      id: new ObjectId().toString(),

      name: 'New',
      surname: 'User',
      mobile: '',
      email: '',
      createdBy: null,
      createdOn: new Date(),
      locale: Constants.DEFAULT_LOCALE,
      role: UserRole.BASIC,
      status: UserStatus.PENDING
    };
  }

  private static getEndUserLicenseAgreementFromFile(language = 'en'): string {
    const centralSystemFrontEndConfig = Configuration.getCentralSystemFrontEndConfig();
    const startTime = Logging.traceDatabaseRequestStart();
    let eulaText = null;
    try {
      eulaText = fs.readFileSync(`${global.appRoot}/assets/eula/${language}/end-user-agreement.html`, 'utf8');
    } catch (error) {
      eulaText = fs.readFileSync(`${global.appRoot}/assets/eula/en/end-user-agreement.html`, 'utf8');
    }
    // Build Front End URL
    const frontEndURL = centralSystemFrontEndConfig.protocol + '://' +
      centralSystemFrontEndConfig.host + ':' + centralSystemFrontEndConfig.port.toString();
    // Parse the auth and replace values
    eulaText = Mustache.render(
      eulaText,
      {
        'chargeAngelsURL': frontEndURL
      }
    );
    void Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getEndUserLicenseAgreementFromFile', startTime, eulaText);
    return eulaText;
  }

  public static async clearUserSiteAdmin(userID: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();
    // Execute
    await global.database.getCollection<any>('siteusers').updateMany(
      { userID: DatabaseUtils.convertToObjectID(userID) },
      {
        $set: {
          siteAdmin: false
        }
      });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'clearUserSiteAdmin', startTime, { userID });
  }

  public static async saveUserAdminData(userID: string,
    params: {}): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Set data
    const updatedUserMDB: any = {};

    // Modify and return the modified document
    await global.database.getCollection<any>('users').findOneAndUpdate(
      { '_id': DatabaseUtils.convertToObjectID(userID) },
      { $set: updatedUserMDB });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveUserAdminData', startTime, params);
  }

}
