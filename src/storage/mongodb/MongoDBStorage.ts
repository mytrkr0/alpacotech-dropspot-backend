import { MongoClient, Db, Collection, ChangeStreamDocument, GridFSBucket, ReadPreferenceMode, IndexSpecification, CreateIndexesOptions, CollectionOptions, ReadPreference } from "mongodb";
import urlencode from "urlencode";
import LockingManager from "../../locking/LockingManager";
import MigrationConfiguration from "../../types/configuration/MigrationConfiguration";
import StorageConfiguration from "../../types/configuration/StorageConfiguration";
import { DatabaseDocumentChange } from "../../types/GlobalType";
import { LockEntity } from "../../types/Locking";
import { ServerAction } from "../../types/Server";
import DatabaseUtils from "./DatabaseUtils";
import mongoUriBuilder, { MongoUriConfig } from "mongo-uri-builder";
import BackendError from "../../exception/BackendError";
import Configuration from "../../utils/Configuration";
import Constants from "../../utils/Constants";
import Logging from "../../utils/Logging";
import Utils from "../../utils/Utils";

const MODULE_NAME = 'MongoDBStorage';

export default class MongoDBStorage {
    private mongoDBClient: MongoClient;
    private database: Db;
    private dbPingFailed = 0;
    private readonly dbConfig: StorageConfiguration;
    private readonly migrationConfig: MigrationConfiguration;

    // Create database access
    public constructor(dbConfig: StorageConfiguration) {
        this.dbConfig = dbConfig;
        this.migrationConfig = Configuration.getMigrationConfig();
    }

    public getDatabase(): Db {
        return this.database;
    }

    public getCollection<T>(collectionName: string): Collection<T> {
        if (!this.database) {
            throw new BackendError({
                module: MODULE_NAME,
                method: 'getCollection',
                message: 'Not supposed to call getCollection before database start',
                action: ServerAction.MONGO_DB
            });
        }
        return this.database.collection<T>(DatabaseUtils.getCollectionName(collectionName));
    }

    public async watchDatabaseCollection(collectionName: string,
        callback: (documentID: unknown, documentChange: DatabaseDocumentChange, document: unknown) => void): Promise<void> {
        if (!this.database) {
            throw new BackendError({
                module: MODULE_NAME,
                method: 'watchDatabaseCollection',
                message: 'Database has not yet started',
                action: ServerAction.MONGO_DB
            });
        }
        // Get the DB collection
        const dbCollection = this.getCollection(collectionName);
        if (!dbCollection) {
            throw new BackendError({
                module: MODULE_NAME,
                method: 'watchDatabaseCollection',
                message: `Database collection '${collectionName}' has not been found!`,
                action: ServerAction.MONGO_DB
            });
        }
        // Watch
        const changeStream = dbCollection.watch([], { fullDocument: 'updateLookup' });
        const message = `Database collection '${collectionName}' is being watched`;
        Utils.isDevelopmentEnv() && Logging.logConsoleDebug(message);
        await Logging.logDebug({
            action: ServerAction.MONGO_DB,
            message, module: MODULE_NAME, method: 'watchDatabaseCollection'
        });
        // Trigger callbacks
        changeStream.on('change', (changeStreamDocument: ChangeStreamDocument) => {
            const documentID = changeStreamDocument['documentKey'] ? changeStreamDocument['documentKey']['_id'] : null;
            const documentChange = changeStreamDocument.operationType;
            const fullDocument = changeStreamDocument['fullDocument'];
            // Callback
            callback(documentID, documentChange as DatabaseDocumentChange, fullDocument);
        });
    }

    public async stop(): Promise<void> {
        if (this.mongoDBClient) {
            await this.mongoDBClient.close();
            this.database = null;
            this.mongoDBClient = null;
        }
    }

    public async start(): Promise<void> {
        Logging.logConsoleDebug(`Connecting to '${this.dbConfig.implementation}'...`);
        // Build EVSE URL
        let mongoUrl: string;
        // URI provided?
        if (this.dbConfig.uri) {
            // Yes: use it
            mongoUrl = this.dbConfig.uri;
            // Build URI without replicaset
        } else {
            const uri: MongoUriConfig = {
                host: urlencode(this.dbConfig.host),
                port: Utils.convertToInt(urlencode(this.dbConfig.port.toString())),
                username: urlencode(this.dbConfig.user),
                password: urlencode(this.dbConfig.password),
                database: urlencode(this.dbConfig.database),
                options: {
                    readPreference: this.dbConfig.readPreference ? this.dbConfig.readPreference as ReadPreferenceMode : ReadPreferenceMode.secondaryPreferred
                }
            };
            // Set the Replica Set
            if (this.dbConfig.replicaSet) {
                uri.options.replicaSet = this.dbConfig.replicaSet;
            }
            mongoUrl = mongoUriBuilder(uri);
        }
        // Connect to EVSE
        Logging.logConsoleDebug(`Connecting to '${mongoUrl}'`);
        // Connection pool size
        let minPoolSize: number, maxPoolSize: number;
        if (this.dbConfig.minPoolSize && this.dbConfig.maxPoolSize) {
            // New configuration (K8S)
            minPoolSize = this.dbConfig.minPoolSize;
            maxPoolSize = this.dbConfig.maxPoolSize;
        } else if (this.dbConfig.poolSize) {
            // Legacy configuration (AWS FARGATE)
            minPoolSize = Math.floor(this.dbConfig.poolSize / 2);
            maxPoolSize = this.dbConfig.poolSize;
        } else {
            // Default values
            minPoolSize = 10;
            maxPoolSize = 100;
        }
        // Mongo Client to EVSE DB
        this.mongoDBClient = await MongoClient.connect(
            mongoUrl,
            {
                minPoolSize,
                maxPoolSize,
                loggerLevel: this.dbConfig.debug ? 'debug' : null,
                readPreference: this.dbConfig.readPreference ? this.dbConfig.readPreference as ReadPreferenceMode : ReadPreferenceMode.secondaryPreferred
            }
        );
        this.database = this.mongoDBClient.db();
        // Keep a global reference
        global.database = this;
        // Check Database only when migration is active
        if (this.migrationConfig?.active) {
            await this.checkDatabase();
        }
        Logging.logConsoleDebug(`Connected to '${this.dbConfig.implementation}' successfully`);
    }

    public async ping(): Promise<boolean> {
        if (this.database) {
            const startTime = Logging.traceDatabaseRequestStart();
            try {
                // Ping the DB
                const result = await this.database.command({ ping: 1 });
                // Check time spent
                const totalTime = Date.now() - startTime;
                if (totalTime > Constants.DB_MAX_PING_TIME_MILLIS) {
                    throw new Error(`Database ping took ${totalTime} ms instead of ${Constants.DB_MAX_PING_TIME_MILLIS}`);
                }
                this.dbPingFailed = 0;
                return (result.ok === 1);
            } catch (error) {
                this.dbPingFailed++;
                const message = `${this.dbPingFailed} database ping(s) failed: ${error.message as string}`;
                Logging.logConsoleError(message);
                await Logging.logError({
                    action: ServerAction.MONGO_DB,
                    module: MODULE_NAME, method: 'ping',
                    message, detailedMessages: { error: error.stack }
                });
                return false;
            } finally {
                await Logging.traceDatabaseRequestEnd(MODULE_NAME, 'ping', startTime, {});
            }
        }
        return true;
    }

    private async checkDatabase(): Promise<void> {
        // Safety check
        if (!this.database) {
            throw new BackendError({
                module: MODULE_NAME,
                method: 'checkDatabase',
                message: 'Not supposed to call checkDatabase before database start',
                action: ServerAction.MONGO_DB
            });
        }
        await this.handleCheckAndCreateDatabase();

    }

    private async handleCheckAndCreateDatabase() {
        try {
            // Database creation Lock
            const databaseLock = LockingManager.createExclusiveLock(LockEntity.DATABASE, 'check-database');
            if (await LockingManager.acquire(databaseLock)) {
                try {
                    // Check only collections with indexes
                    // Locks
                    await this.handleIndexesInCollection('locks', []);
                    // Users
                    await this.handleIndexesInCollection('users', [
                        { fields: { email: 1 }, options: { unique: true } }
                    ]);
                    // Logs
                    await this.handleIndexesInCollection('logs', [
                        { fields: { timestamp: 1 }, options: { expireAfterSeconds: 14 * 24 * 3600 } },
                        { fields: { type: 1, timestamp: 1 } },
                        { fields: { action: 1, timestamp: 1 } },
                        { fields: { level: 1, timestamp: 1 } },
                        { fields: { source: 1, timestamp: 1 } },
                        { fields: { host: 1, timestamp: 1 } },
                        { fields: { message: 'text', source: 'text', } },
                    ]);
                    // Rapid Actions (for spam detection)
                    await this.handleIndexesInCollection('rapid_actions', [
                        { fields: { timestamp: 1 }, options: { expireAfterSeconds: 3600 } }, // 1 hour TTL
                        { fields: { userID: 1, action: 1, timestamp: 1 } },
                    ]);
                    // Waitlists (unique constraint on dropID + userID)
                    await this.handleIndexesInCollection('waitlists', [
                        { fields: { dropID: 1, userID: 1 }, options: { unique: true } },
                        { fields: { dropID: 1, priorityScore: -1, timestamp: 1 } }, // For priority-based sorting
                        { fields: { userID: 1 } },
                        { fields: { timestamp: 1 } },
                    ]);
                    // Claims (unique constraint on dropID + userID)
                    await this.handleIndexesInCollection('claims', [
                        { fields: { dropID: 1, userID: 1 }, options: { unique: true } },
                        { fields: { claimCode: 1 }, options: { unique: true } },
                        { fields: { dropID: 1 } },
                        { fields: { userID: 1 } },
                        { fields: { timestamp: 1 } },
                    ]);
                } finally {
                    // Release the database creation Lock
                    await LockingManager.release(databaseLock);
                }
            }
        } catch (error) {
            const message = 'Error while checking Database';
            Logging.logConsoleError(message);
            await Logging.logError({
                action: ServerAction.MONGO_DB,
                module: MODULE_NAME, method: 'handleIndexesInCollection',
                message, detailedMessages: { error: error.stack }
            });
        }
    }

    private async handleIndexesInCollection(
        name: string, indexes?: { fields: IndexSpecification; options?: CreateIndexesOptions }[]): Promise<void> {
        // Safety check
        if (!this.database) {
            throw new BackendError({
                module: MODULE_NAME,
                method: 'handleIndexesInCollection',
                message: 'Not supposed to call handleIndexesInCollection before database start',
                action: ServerAction.MONGO_DB
            });
        }
        // We force read preference to target the primary node
        const collectionOptions: CollectionOptions = { readPreference: ReadPreference.PRIMARY };
        try {
            // Get all the collections
            const collectionName = DatabaseUtils.getCollectionName(name);
            const currentCollections = await this.database.listCollections({ name: collectionName }, collectionOptions).toArray();
            const foundCollection = currentCollections.find((collection) => collection.name === collectionName);
            // Create
            if (!foundCollection) {
                try {
                    await this.database.createCollection(collectionName);
                } catch (error) {
                    const message = `Error in creating collection '${collectionName}': ${error.message as string}`;
                    Logging.logConsoleError(message);
                    await Logging.logError({
                        action: ServerAction.MONGO_DB,
                        module: MODULE_NAME, method: 'handleIndexesInCollection',
                        message, detailedMessages: { error: error.stack, collectionName, name, indexes }
                    });
                }
            }
            // Indexes?
            if (indexes) {
                // Get current indexes
                let databaseIndexes = await this.database.collection(collectionName, collectionOptions).listIndexes().toArray();
                // Drop indexes
                for (const databaseIndex of databaseIndexes) {
                    if (databaseIndex.key._id) {
                        continue;
                    }
                    let foundIndex = indexes.find((index) => this.buildIndexName(index.fields) === databaseIndex.name);
                    // Check DB 'unique' index option
                    if (!Utils.areObjectPropertiesEqual(databaseIndex, foundIndex?.options, 'unique')) {
                        // Force not found: Create
                        foundIndex = null;
                    }
                    // Check DB 'expireAfterSeconds' index option
                    if (!Utils.areObjectPropertiesEqual(databaseIndex, foundIndex?.options, 'expireAfterSeconds')) {
                        // expiration date
                        foundIndex = null;
                    }
                    // Check DB 'expireAfterSeconds' index option
                    if (!Utils.areObjectPropertiesEqual(databaseIndex, foundIndex?.options, 'partialFilterExpression')) {
                        // partial index
                        foundIndex = null;
                    }
                    // Delete the index
                    if (!foundIndex) {
                        if (Utils.isDevelopmentEnv()) {
                            const message = `Drop index '${databaseIndex.name as string}' in collection ${collectionName}`;
                            Utils.isDevelopmentEnv() && Logging.logConsoleDebug(message);
                            await Logging.logInfo({
                                action: ServerAction.MONGO_DB,
                                module: MODULE_NAME, method: 'handleIndexesInCollection',
                                message, detailedMessages: { collectionName, indexes, indexName: databaseIndex.name }
                            });
                        }
                        try {
                            await this.database.collection(collectionName, collectionOptions).dropIndex(databaseIndex.key);
                        } catch (error) {
                            const message = `Error in dropping index '${databaseIndex.name as string}' in '${collectionName}': ${error.message as string}`;
                            Logging.logConsoleError(message);
                            await Logging.logError({
                                action: ServerAction.MONGO_DB,
                                module: MODULE_NAME, method: 'handleIndexesInCollection',
                                message, detailedMessages: { error: error.stack, collectionName, name, indexes, indexName: databaseIndex.name }
                            });
                        }
                    }
                }
                // Get updated indexes
                databaseIndexes = await this.database.collection(collectionName, collectionOptions).listIndexes().toArray();
                // Create indexes
                for (const index of indexes) {
                    const foundDatabaseIndex = databaseIndexes.find((databaseIndex) => this.buildIndexName(index.fields) === databaseIndex.name);
                    // Create the index
                    if (!foundDatabaseIndex) {
                        if (Utils.isDevelopmentEnv()) {
                            const message = `Create index ${JSON.stringify(index)} in collection ${collectionName}`;
                            Utils.isDevelopmentEnv() && Logging.logConsoleDebug(message);
                            await Logging.logInfo({
                                action: ServerAction.MONGO_DB,
                                module: MODULE_NAME, method: 'handleIndexesInCollection',
                                message, detailedMessages: { collectionName, name, indexes, indexFields: index.fields, indexOptions: index.options }
                            });
                        }
                        try {
                            await this.database.collection(collectionName, collectionOptions).createIndex(index.fields, index.options);
                        } catch (error) {
                            const message = `Error in creating index '${JSON.stringify(index.fields)}' with options '${JSON.stringify(index.options)}' in '${collectionName}': ${error.message as string}`;
                            Logging.logConsoleError(message);
                            await Logging.logError({
                                action: ServerAction.MONGO_DB,
                                module: MODULE_NAME, method: 'handleIndexesInCollection',
                                message, detailedMessages: { error: error.stack, collectionName, name, indexes, indexFields: index.fields, indexOptions: index.options }
                            });
                        }
                    }
                }
            }
        } catch (error) {
            const message = `Unexpected error in handling Collection '${name}': ${error.message as string}`;
            Logging.logConsoleError(message);
            await Logging.logError({
                action: ServerAction.MONGO_DB,
                module: MODULE_NAME, method: 'handleIndexesInCollection',
                message, detailedMessages: { error: error.stack, name, indexes }
            });
        }
    }

    private buildIndexName(indexes: IndexSpecification): string {
        const indexNameValues: string[] = [];
        for (const indexKey in indexes as any) {
            indexNameValues.push(indexKey);
            indexNameValues.push(indexes[indexKey]);
        }
        return indexNameValues.join('_');
    }
}
