import Constants from "../../utils/Constants";
import Logging from "../../utils/Logging";
import Utils from "../../utils/Utils";
import global, { DatabaseCount, FilterParams } from "../../types/GlobalType";
import DatabaseUtils from "./DatabaseUtils";
import { ObjectId } from "bson";
import BackendError from "../../exception/BackendError";
import DbParams from "../../types/database/DbParams";
import { DataResult } from "../../types/DataResult";
import Drop, { WaitList, ClaimData } from "../../types/Drop";
import { ServerAction } from "../../types/Server";
import UserStorage from "./UserStorage";
import Configuration from "../../utils/Configuration";

const MODULE_NAME = 'DropStorage';

export default class DropStorage {
  public static async getDrop(id: string = Constants.UNKNOWN_OBJECT_ID,
    params: {} = {}, projectFields?: string[]): Promise<Drop> {
    const dropMDB = await DropStorage.getDrops({
      dropIDs: [id],
    }, Constants.DB_PARAMS_SINGLE_RECORD, projectFields);
    return dropMDB.count === 1 ? dropMDB.result[0] : null;
  }

  public static async saveDrop(dropToSave: Drop, saveImage = false): Promise<string> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Check if ID is provided
    if (!dropToSave.id && !dropToSave.title) {
      throw new BackendError({
        module: MODULE_NAME,
        method: 'saveDrop',
        message: 'Drop has no ID and no Title'
      });
    }
    // Build Request
    const dropFilter: any = {};
    if (dropToSave.id) {
      dropFilter._id = DatabaseUtils.convertToObjectID(dropToSave.id);
    } else {
      dropFilter.title = dropToSave.title;
    }
    // Properties to save
    const dropMDB: any = {
      _id: dropToSave.id ? DatabaseUtils.convertToObjectID(dropToSave.id) : new ObjectId(),
      title: dropToSave.title,
      description: dropToSave.description,
      startAt: dropToSave.startAt,
      claimStartAt: dropToSave.claimStartAt,
      maxClaims: dropToSave.maxClaims,
      status: dropToSave.status,
    };
    // Check Created/Last Changed By
    DatabaseUtils.addLastChangedCreatedProps(dropMDB, dropToSave);
    // Modify and return the modified document
    await global.database.getCollection<any>('drops').findOneAndUpdate(
      dropFilter,
      { $set: dropMDB },
      { upsert: true, returnDocument: 'after' });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'saveDrop', startTime, dropMDB);
    return dropMDB._id.toString();
  }

  public static async getDrops(
    params: {
      search?: string;
      dropIDs?: string[];
      statuses?: string[];
    },
    dbParams: DbParams, projectFields?: string[]): Promise<DataResult<Drop>> {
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
        { 'title': { $regex: params.search, $options: 'i' } },
        { 'description': { $regex: params.search, $options: 'i' } },
      ];
      if (DatabaseUtils.isObjectID(params.search)) {
        filters.$or.push({ '_id': DatabaseUtils.convertToObjectID(params.search) });
      }
    }
    // Drops
    if (!Utils.isEmptyArray(params.dropIDs)) {
      filters._id = { $in: params.dropIDs.map((dropID) => DatabaseUtils.convertToObjectID(dropID)) };
    }
    // Status
    if (!Utils.isEmptyArray(params.statuses)) {
      filters.status = { $in: params.statuses };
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
    const dropsCountMDB = await global.database.getCollection<any>('drops')
      .aggregate([...aggregation, { $count: 'count' }], DatabaseUtils.buildAggregateOptions())
      .toArray() as DatabaseCount[];
    // Check if only the total count is requested
    if (dbParams.onlyRecordCount) {
      // Return only the count
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getDrops', startTime, dropsCountMDB);
      return {
        count: (!Utils.isEmptyArray(dropsCountMDB) ? dropsCountMDB[0].count : 0),
        result: []
      };
    }
    // Remove the limit
    aggregation.pop();
    // Sort
    if (!dbParams.sort) {
      dbParams.sort = { createdOn: -1 };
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
    const dropsMDB = await global.database.getCollection<any>('drops')
      .aggregate<any>(aggregation, DatabaseUtils.buildAggregateOptions())
      .toArray() as Drop[];
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getDrops', startTime, dropsMDB);
    return {
      count: DatabaseUtils.getCountFromDatabaseCount(dropsCountMDB[0]),
      result: dropsMDB,
      projectFields: projectFields
    };
  }

  public static async deleteDrop(id: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Delete Drop
    await global.database.getCollection<any>('drops')
      .findOneAndDelete({ '_id': DatabaseUtils.convertToObjectID(id) });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'deleteDrop', startTime, { id });
  }

  public static async isUserInWaitList(dropID: string, userID: string): Promise<boolean> {
    const startTime = Logging.traceDatabaseRequestStart();
    const waitListCount = await DropStorage.getWaitLists({
      dropID, userID,
    }, Constants.DB_PARAMS_COUNT_ONLY);
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'isUserInWaitList', startTime, { dropID, userID, exists: waitListCount.count > 0 });
    return waitListCount.count > 0;
  }

  /*public static async isUserInWaitList(dropID: string, userID: string): Promise<boolean> {
    const startTime = Logging.traceDatabaseRequestStart();
    const existingWaitList = await global.database.getCollection<any>('waitlists')
      .findOne({
        dropID: DatabaseUtils.convertToObjectID(dropID),
        userID: DatabaseUtils.convertToObjectID(userID)
      });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'isUserInWaitList', startTime, { dropID, userID, exists: !!existingWaitList });
    return !!existingWaitList;
  }*/

  public static async recordRapidActionAttempt(userID: string, action: ServerAction, dropID?: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    const rapidActionMDB: any = {
      _id: new ObjectId(),
      userID: DatabaseUtils.convertToObjectID(userID),
      action: action.toString(),
      dropID: dropID ? DatabaseUtils.convertToObjectID(dropID) : null,
      timestamp: new Date(),
    };

    await global.database.getCollection<any>('rapid_actions').insertOne(rapidActionMDB);
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'recordRapidActionAttempt', startTime, rapidActionMDB);
  }

  public static async countRapidActionAttempts(userID: string, timeWindowSeconds: number = 60): Promise<number> {
    const startTime = Logging.traceDatabaseRequestStart();
    const timeWindowStart = new Date(Date.now() - timeWindowSeconds * 1000);

    // Count all drop-related rapid actions (join, leave, claim)
    const rapidActionsCount = await global.database.getCollection<any>('rapid_actions')
      .countDocuments({
        userID: DatabaseUtils.convertToObjectID(userID),
        action: { $in: [ServerAction.DROP_JOIN, ServerAction.DROP_LEAVE, ServerAction.DROP_CLAIM] },
        timestamp: { $gte: timeWindowStart }
      });

    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'countRapidActionAttempts', startTime, { userID, timeWindowSeconds, count: rapidActionsCount });
    return rapidActionsCount;
  }

  public static calculatePriorityCoefficients(): { A: number; B: number; C: number } {
    // Get seed from configuration
    const seedConfig = Configuration.getSeedConfig();
    const seed = seedConfig?.seed || '000000000000'; // Default fallback
    // Calculate coefficients from seed
    // A = 7 + (int(seed[0:2], 16) % 5)
    // B = 13 + (int(seed[2:4], 16) % 7)
    // C = 3 + (int(seed[4:6], 16) % 3)
    const A = 7 + (parseInt(seed.substring(0, 2), 16) % 5);
    const B = 13 + (parseInt(seed.substring(2, 4), 16) % 7);
    const C = 3 + (parseInt(seed.substring(4, 6), 16) % 3);

    return { A, B, C };
  }

  public static async calculatePriorityScore(userID: string, dropStartAt: Date, action: ServerAction): Promise<number> {
    // Get user info
    const user = await UserStorage.getUser(userID);
    // If user not found, return 0
    if (!user) {
      return 0;
    }
    // Base score
    const base = 100;
    // Get coefficients from seed
    const { A, B, C } = DropStorage.calculatePriorityCoefficients();
    // Calculate signup_latency_ms: time between user creation and drop start (in milliseconds)
    const signupLatencyMs = user.createdOn && dropStartAt ? Math.max(0, dropStartAt.getTime() - user.createdOn.getTime()) : 0;
    // Calculate account_age_days: days since user account creation
    const accountAgeDays = user.createdOn ? Math.floor((Date.now() - user.createdOn.getTime()) / (1000 * 60 * 60 * 24)) : 0;
    // Count rapid action attempts in last 60 seconds (join, leave, claim combined)
    const rapidActions = await DropStorage.countRapidActionAttempts(userID, 60);
    // Calculate priority score
    const priorityScore = base + (signupLatencyMs % A) + (accountAgeDays % B) - (rapidActions % C);
    // Ensure non-negative
    return Math.max(0, priorityScore);
  }

  public static async addToWaitList(dropID: string, userID: string, dropStartAt: Date, action: ServerAction): Promise<string> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Check if user is already in waitlist
    const existingWaitList = await global.database.getCollection<any>('waitlists')
      .findOne({
        dropID: DatabaseUtils.convertToObjectID(dropID),
        userID: DatabaseUtils.convertToObjectID(userID)
      });

    if (existingWaitList) {
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'addToWaitList', startTime, { dropID, userID });
      return existingWaitList._id.toString();
    }

    // Calculate priority score
    const priorityScore = await DropStorage.calculatePriorityScore(userID, dropStartAt, action);

    // Add to waitlist
    const waitListMDB: any = {
      _id: new ObjectId(),
      dropID: DatabaseUtils.convertToObjectID(dropID),
      userID: DatabaseUtils.convertToObjectID(userID),
      timestamp: new Date(),
      priorityScore,
    };

    await global.database.getCollection<any>('waitlists').insertOne(waitListMDB);
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'addToWaitList', startTime, waitListMDB);
    return waitListMDB._id.toString();
  }

  public static async removeFromWaitList(dropID: string, userID: string): Promise<void> {
    const startTime = Logging.traceDatabaseRequestStart();

    await global.database.getCollection<any>('waitlists')
      .findOneAndDelete({
        dropID: DatabaseUtils.convertToObjectID(dropID),
        userID: DatabaseUtils.convertToObjectID(userID)
      });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'removeFromWaitList', startTime, { dropID, userID });
  }

  public static async getWaitLists(
    params: {
      dropID?: string;
      dropIDs?: string[];
      userID?: string;
      userIDs?: string[];
      startDateTime?: Date;
      endDateTime?: Date;
      search?: string;
      waitListIDs?: string[];
    },
    dbParams: DbParams, projectFields?: string[]): Promise<DataResult<WaitList>> {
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

    // Search
    if (params.search) {
      filters.$or = [];
      if (DatabaseUtils.isObjectID(params.search)) {
        filters.$or.push({ '_id': DatabaseUtils.convertToObjectID(params.search) });
        filters.$or.push({ 'dropID': DatabaseUtils.convertToObjectID(params.search) });
        filters.$or.push({ 'userID': DatabaseUtils.convertToObjectID(params.search) });
      }
    }

    // WaitListIDs
    if (!Utils.isEmptyArray(params.waitListIDs)) {
      filters._id = { $in: params.waitListIDs.map((waitListID) => DatabaseUtils.convertToObjectID(waitListID)) };
    }

    // DropID (single or multiple)
    if (params.dropID) {
      filters.dropID = DatabaseUtils.convertToObjectID(params.dropID);
    } else if (!Utils.isEmptyArray(params.dropIDs)) {
      filters.dropID = { $in: params.dropIDs.map((dropID) => DatabaseUtils.convertToObjectID(dropID)) };
    }
    // UserID (single or multiple)
    if (params.userID) {
      filters.userID = DatabaseUtils.convertToObjectID(params.userID);
    } else if (!Utils.isEmptyArray(params.userIDs)) {
      filters.userID = { $in: params.userIDs.map((userID) => DatabaseUtils.convertToObjectID(userID)) };
    }
    // Date provided?
    if (params.startDateTime || params.endDateTime) {
      filters.timestamp = {};
      // Start date
      if (params.startDateTime) {
        filters.timestamp.$gte = Utils.convertToDate(params.startDateTime);
      }
      // End date
      if (params.endDateTime) {
        filters.timestamp.$lte = Utils.convertToDate(params.endDateTime);
      }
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
    const waitListsCountMDB = await global.database.getCollection<any>('waitlists')
      .aggregate([...aggregation, { $count: 'count' }], DatabaseUtils.buildAggregateOptions())
      .toArray() as DatabaseCount[];
    // Check if only the total count is requested
    if (dbParams.onlyRecordCount) {
      // Return only the count
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getWaitLists', startTime, waitListsCountMDB);
      return {
        count: (!Utils.isEmptyArray(waitListsCountMDB) ? waitListsCountMDB[0].count : 0),
        result: []
      };
    }
    // Remove the limit
    aggregation.pop();
    // Sort
    if (!dbParams.sort) {
      dbParams.sort = { timestamp: 1 };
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
    // Convert ObjectIDs to strings
    DatabaseUtils.pushConvertObjectIDToString(aggregation, 'userID');
    DatabaseUtils.pushConvertObjectIDToString(aggregation, 'dropID');
    // Set default priorityScore if null
    aggregation.push({
      $addFields: {
        priorityScore: { $ifNull: ['$priorityScore', 0] }
      }
    });
    // Project
    DatabaseUtils.projectFields(aggregation, projectFields);
    // Read DB
    const waitListsMDB = await global.database.getCollection<any>('waitlists')
      .aggregate<any>(aggregation, DatabaseUtils.buildAggregateOptions())
      .toArray() as WaitList[];

    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getWaitLists', startTime, waitListsMDB);
    return {
      count: DatabaseUtils.getCountFromDatabaseCount(waitListsCountMDB[0]),
      result: waitListsMDB,
      projectFields: projectFields
    };
  }

  public static async getWaitListByDropID(dropID: string = Constants.UNKNOWN_OBJECT_ID,
    params: {} = {}, projectFields?: string[]): Promise<WaitList[]> {
    const waitListsMDB = await DropStorage.getWaitLists({
      dropID: dropID,
    }, Constants.DB_PARAMS_MAX_LIMIT, projectFields);
    return waitListsMDB.result;
  }

  public static async getWaitListByUserID(userID: string = Constants.UNKNOWN_OBJECT_ID,
    params: {} = {}, projectFields?: string[]): Promise<WaitList[]> {
    const waitListsMDB = await DropStorage.getWaitLists({
      userID: userID,
    }, Constants.DB_PARAMS_MAX_LIMIT, projectFields);
    return waitListsMDB.result;
  }

  public static async getClaimsByDropID(dropID: string = Constants.UNKNOWN_OBJECT_ID,
    params: {} = {}, projectFields?: string[]): Promise<ClaimData[]> {
    const claimsMDB = await DropStorage.getClaims({
      dropID: dropID,
    }, Constants.DB_PARAMS_MAX_LIMIT, projectFields);
    return claimsMDB.result;
  }

  public static async getClaimsByUserID(userID: string = Constants.UNKNOWN_OBJECT_ID,
    params: {} = {}, projectFields?: string[]): Promise<ClaimData[]> {
    const claimsMDB = await DropStorage.getClaims({
      userID: userID,
    }, Constants.DB_PARAMS_MAX_LIMIT, projectFields);
    return claimsMDB.result;
  }

  public static async getClaimByUserID(userID: string = Constants.UNKNOWN_OBJECT_ID, dropID: string = Constants.UNKNOWN_OBJECT_ID,
    projectFields?: string[]): Promise<ClaimData> {
    const claimsMDB = await DropStorage.getClaims({
      dropID, userID,
    }, Constants.DB_PARAMS_MAX_LIMIT, projectFields);
    return claimsMDB.count === 1 ? claimsMDB.result[0] : null;
  }

  public static async isUserClaimedDrop(dropID: string, userID: string): Promise<boolean> {
    const startTime = Logging.traceDatabaseRequestStart();
    const existingClaim = await global.database.getCollection<any>('claims')
      .findOne({
        dropID: DatabaseUtils.convertToObjectID(dropID),
        userID: DatabaseUtils.convertToObjectID(userID)
      });
    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'isUserClaimedDrop', startTime, { dropID, userID, exists: !!existingClaim });
    return !!existingClaim;
  }

  public static async getClaimByClaimCode(claimCode: string): Promise<ClaimData> {
    const startTime = Logging.traceDatabaseRequestStart();

    const claimMDB = await global.database.getCollection<any>('claims')
      .findOne({ claimCode: claimCode });

    if (!claimMDB) {
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getClaimByClaimCode', startTime, { claimCode });
      return null;
    }

    const claim: ClaimData = {
      id: claimMDB._id.toString(),
      waitListID: claimMDB.waitListID ? (typeof claimMDB.waitListID === 'string' ? claimMDB.waitListID : claimMDB.waitListID.toString()) : '',
      timestamp: claimMDB.timestamp,
      userID: claimMDB.userID ? claimMDB.userID.toString() : claimMDB.userID,
      dropID: claimMDB.dropID ? claimMDB.dropID.toString() : claimMDB.dropID,
      claimCode: claimMDB.claimCode,
      priorityScore: claimMDB.priorityScore || 0
    };

    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getClaimByClaimCode', startTime, claim);
    return claim;
  }

  public static async findAvailableClaimCode(): Promise<string> {
    let existingClaim: ClaimData;
    do {
      // Generate new claim code
      const claimCode = Utils.generateClaimCode();
      existingClaim = await DropStorage.getClaimByClaimCode(claimCode);
      if (existingClaim) {
        await Logging.logWarning({
          module: MODULE_NAME,
          method: 'findAvailableClaimCode',
          action: ServerAction.DROP_CLAIM,
          message: `Claim code '${claimCode}' already exists, generating a new one...`,
        });
      } else {
        return claimCode;
      }
    } while (existingClaim);
    return null;
  }

  public static async claimDrop(dropID: string, userID: string, dropStartAt: Date, action: ServerAction): Promise<ClaimData> {
    const startTime = Logging.traceDatabaseRequestStart();

    // Check current claim count
    const drop = await DropStorage.getDrop(dropID);
    if (!drop) {
      throw new BackendError({
        module: MODULE_NAME,
        method: 'claimDrop',
        message: `Drop with ID '${dropID}' does not exist`
      });
    }

    // Get current claims count
    const currentClaims = await global.database.getCollection<any>('claims').countDocuments({ dropID: DatabaseUtils.convertToObjectID(dropID) });

    // Check if max claims reached
    if (currentClaims >= drop.maxClaims) {
      throw new BackendError({
        module: MODULE_NAME,
        method: 'claimDrop',
        message: `Maximum claims (${drop.maxClaims}) reached for drop '${dropID}'`
      });
    }

    // Check if user already claimed
    const existingClaim = await global.database.getCollection<any>('claims').findOne({
      dropID: DatabaseUtils.convertToObjectID(dropID),
      userID: DatabaseUtils.convertToObjectID(userID)
    });

    if (existingClaim) {
      const claim: ClaimData = {
        id: existingClaim._id.toString(),
        waitListID: existingClaim.waitListID ? (typeof existingClaim.waitListID === 'string' ? existingClaim.waitListID : existingClaim.waitListID.toString()) : '',
        timestamp: existingClaim.timestamp,
        userID: existingClaim.userID ? existingClaim.userID.toString() : existingClaim.userID,
        dropID: existingClaim.dropID ? existingClaim.dropID.toString() : existingClaim.dropID,
        claimCode: existingClaim.claimCode,
        priorityScore: existingClaim.priorityScore || 0
      };
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'claimDrop', startTime, claim);
      return claim;
    }
    // Get waitlist entry before removing it (to get waitListID and validate priority score)
    const waitListEntry = await global.database.getCollection<any>('waitlists').findOne({
      dropID: DatabaseUtils.convertToObjectID(dropID),
      userID: DatabaseUtils.convertToObjectID(userID)
    });

    if (!waitListEntry) {
      throw new BackendError({
        module: MODULE_NAME,
        method: 'claimDrop',
        message: `User '${userID}' is not in waitlist for drop '${dropID}'`
      });
    }

    // Re-validate priority score at claim time (fairness check)
    const currentPriorityScore = await DropStorage.calculatePriorityScore(userID, dropStartAt, action);
    const waitListPriorityScore = waitListEntry.priorityScore || 0;

    // Use the higher priority score (in case user's score improved)
    const finalPriorityScore = Math.max(currentPriorityScore, waitListPriorityScore);

    // Generate unique claim code (A-Z, 0-9)
    const claimCode = await DropStorage.findAvailableClaimCode();
    // Create claim
    const claimMDB: any = {
      _id: new ObjectId(),
      dropID: DatabaseUtils.convertToObjectID(dropID),
      userID: DatabaseUtils.convertToObjectID(userID),
      timestamp: new Date(),
      claimCode,
      waitListID: waitListEntry._id,
      priorityScore: finalPriorityScore,
    };

    await global.database.getCollection<any>('claims').insertOne(claimMDB);

    // Remove from waitlist
    await global.database.getCollection<any>('waitlists')
      .findOneAndDelete({
        dropID: DatabaseUtils.convertToObjectID(dropID),
        userID: DatabaseUtils.convertToObjectID(userID)
      });

    // Update drop status if all claims are made
    if (currentClaims + 1 >= drop.maxClaims) {
      await global.database.getCollection<any>('drops')
        .findOneAndUpdate(
          { '_id': DatabaseUtils.convertToObjectID(dropID) },
          { $set: { status: 'completed' } }
        );
    }

    const claim: ClaimData = {
      id: claimMDB._id.toString(),
      waitListID: claimMDB.waitListID ? claimMDB.waitListID.toString() : '',
      timestamp: claimMDB.timestamp,
      userID: claimMDB.userID ? claimMDB.userID.toString() : claimMDB.userID,
      dropID: claimMDB.dropID ? claimMDB.dropID.toString() : claimMDB.dropID,
      claimCode: claimMDB.claimCode,
      priorityScore: claimMDB.priorityScore || 0
    };

    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'claimDrop', startTime, claim);
    return claim;
  }

  public static async getClaims(
    params: {
      dropID?: string;
      dropIDs?: string[];
      userID?: string;
      userIDs?: string[];
      claimCode?: string;
      claimCodes?: string[];
      startDateTime?: Date;
      endDateTime?: Date;
      search?: string;
      claimIDs?: string[];
    },
    dbParams: DbParams, projectFields?: string[]): Promise<DataResult<ClaimData>> {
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

    // Search
    if (params.search) {
      filters.$or = [
        { 'claimCode': { $regex: params.search, $options: 'i' } },
      ];
      if (DatabaseUtils.isObjectID(params.search)) {
        filters.$or.push({ '_id': DatabaseUtils.convertToObjectID(params.search) });
      }
    }

    // ClaimIDs
    if (!Utils.isEmptyArray(params.claimIDs)) {
      filters._id = { $in: params.claimIDs.map((claimID) => DatabaseUtils.convertToObjectID(claimID)) };
    }

    // DropID (single or multiple)
    if (params.dropID) {
      filters.dropID = DatabaseUtils.convertToObjectID(params.dropID);
    } else if (!Utils.isEmptyArray(params.dropIDs)) {
      filters.dropID = { $in: params.dropIDs.map((dropID) => DatabaseUtils.convertToObjectID(dropID)) };
    }
    // UserID (single or multiple)
    if (params.userID) {
      filters.userID = DatabaseUtils.convertToObjectID(params.userID);
    } else if (!Utils.isEmptyArray(params.userIDs)) {
      filters.userID = { $in: params.userIDs.map((userID) => DatabaseUtils.convertToObjectID(userID)) };
    }
    // ClaimCode (single)
    if (params.claimCode) {
      filters.claimCode = params.claimCode;
    }
    // ClaimCodes (multiple)
    if (!Utils.isEmptyArray(params.claimCodes)) {
      filters.claimCode = { $in: params.claimCodes };
    }
    // Date provided?
    if (params.startDateTime || params.endDateTime) {
      filters.timestamp = {};
      // Start date
      if (params.startDateTime) {
        filters.timestamp.$gte = Utils.convertToDate(params.startDateTime);
      }
      // End date
      if (params.endDateTime) {
        filters.timestamp.$lte = Utils.convertToDate(params.endDateTime);
      }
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
    const claimsCountMDB = await global.database.getCollection<any>('claims')
      .aggregate([...aggregation, { $count: 'count' }], DatabaseUtils.buildAggregateOptions())
      .toArray() as DatabaseCount[];
    // Check if only the total count is requested
    if (dbParams.onlyRecordCount) {
      // Return only the count
      await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getClaims', startTime, claimsCountMDB);
      return {
        count: (!Utils.isEmptyArray(claimsCountMDB) ? claimsCountMDB[0].count : 0),
        result: []
      };
    }
    // Remove the limit
    aggregation.pop();
    // Sort
    if (!dbParams.sort) {
      dbParams.sort = { timestamp: 1 };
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
    // Convert ObjectIDs to strings
    DatabaseUtils.pushConvertObjectIDToString(aggregation, 'userID');
    DatabaseUtils.pushConvertObjectIDToString(aggregation, 'dropID');
    DatabaseUtils.pushConvertObjectIDToString(aggregation, 'waitListID');
    // Set default values if null
    aggregation.push({
      $addFields: {
        waitListID: { $ifNull: ['$waitListID', ''] },
        priorityScore: { $ifNull: ['$priorityScore', 0] }
      }
    });
    // Project
    DatabaseUtils.projectFields(aggregation, projectFields);
    // Read DB
    const claimsMDB = await global.database.getCollection<any>('claims')
      .aggregate<any>(aggregation, DatabaseUtils.buildAggregateOptions())
      .toArray() as ClaimData[];

    await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'getClaims', startTime, claimsMDB);
    return {
      count: DatabaseUtils.getCountFromDatabaseCount(claimsCountMDB[0]),
      result: claimsMDB,
      projectFields: projectFields
    };
  }
}
