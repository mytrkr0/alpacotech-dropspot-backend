
import AsyncTaskManager from "./async-task/AsyncTaskManager";
import RestServer from "./server/rest/RestServer";
import MongoDBStorage from "./storage/mongodb/MongoDBStorage";
import AsyncTaskConfiguration from "./types/configuration/AsyncTaskConfiguration";
import CentralSystemRestServiceConfiguration from "./types/configuration/CentralSystemRestServiceConfiguration";
import MigrationConfiguration from "./types/configuration/MigrationConfiguration";
import SchedulerConfiguration from "./types/configuration/SchedulerConfiguration";
import StorageConfiguration from "./types/configuration/StorageConfiguration";
import { ServerAction, ServerType } from "./types/Server";
import Configuration from "./utils/Configuration";
import Constants from "./utils/Constants";
import I18nManager from "./utils/I18nManager";
import Logging from "./utils/Logging";
import Utils from "./utils/Utils";
import SchedulerManager from "./scheduler/SchedulerManager";

const MODULE_NAME = 'Bootstrap';

export default class Bootstrap {
    private static database: MongoDBStorage;
    private static centralRestServer: RestServer;
    private static storageConfig: StorageConfiguration;
    private static centralSystemRestConfig: CentralSystemRestServiceConfiguration;
    private static asyncTaskConfig: AsyncTaskConfiguration;
    private static schedulerConfig: SchedulerConfiguration;

    public static async start(): Promise<void> {
        let serverStarted: ServerType[] = [];
        let startTimeMillis: number;
        const startTimeGlobalMillis = await this.logAndGetStartTimeMillis('Alpacotech DropSpot Server is starting...');

        try {
            // Setup i18n
            I18nManager.initialize();
            Logging.logConsoleDebug(`NodeJS is started in '${process.env.NODE_ENV || 'development'}' mode`);
            // Get all configs
            Bootstrap.storageConfig = Configuration.getStorageConfig();
            Bootstrap.centralSystemRestConfig = Configuration.getCentralSystemRestServiceConfig();
            Bootstrap.asyncTaskConfig = Configuration.getAsyncTaskConfig();
            Bootstrap.schedulerConfig = Configuration.getSchedulerConfig();

            // -------------------------------------------------------------------------
            // Listen to promise failure
            // -------------------------------------------------------------------------
            process.on('unhandledRejection', (reason: any, p: any): void => {
                // eslint-disable-next-line no-console
                Logging.logConsoleError(`Unhandled Rejection: ${p?.toString()}, reason: ${reason as string}`);
                void Logging.logError({
                    action: ServerAction.UNKNOWN_ACTION,
                    module: MODULE_NAME, method: 'start',
                    message: `Unhandled Rejection: ${(reason ? (reason.message ?? reason) : 'Not provided')}`,
                    detailedMessages: (reason ? reason.stack : null)
                });
            });

            // -------------------------------------------------------------------------
            // Connect to the DB
            // -------------------------------------------------------------------------
            // Check database implementation
            startTimeMillis = await this.logAndGetStartTimeMillis('Connecting to the Database...');
            switch (Bootstrap.storageConfig.implementation) {
                // MongoDB?
                case 'mongodb':
                    // Create MongoDB
                    Bootstrap.database = new MongoDBStorage(Bootstrap.storageConfig);
                    break;
                default:
                    Logging.logConsoleError(`Storage Server implementation '${Bootstrap.storageConfig.implementation}' not supported!`);
            }
            // Connect to the Database
            await Bootstrap.database.start();
            await this.logDuration(startTimeMillis, 'Connected to the Database successfully');

            // -------------------------------------------------------------------------
            // Start all the Servers
            // -------------------------------------------------------------------------
            serverStarted = await Bootstrap.startServer();

            // -------------------------------------------------------------------------
            // Init the Scheduler
            // -------------------------------------------------------------------------
            if (Bootstrap.schedulerConfig?.active) {
                startTimeMillis = await this.logAndGetStartTimeMillis('Scheduler is starting...');
                // Start the Scheduler
                await SchedulerManager.init(Bootstrap.schedulerConfig);
                await this.logDuration(startTimeMillis, 'Scheduler has been started successfully');
            }

            // -------------------------------------------------------------------------
            // Init the Async Task
            // -------------------------------------------------------------------------
            if (Bootstrap.asyncTaskConfig?.active) {
                startTimeMillis = await this.logAndGetStartTimeMillis('Async Task manager is starting...');
                // Start the Async Manager
                await AsyncTaskManager.init(Bootstrap.asyncTaskConfig);
                await this.logDuration(startTimeMillis, 'Async Task manager has been started successfully');
            }

            // Keep the server names globally
            if (serverStarted.length === 1) {
                global.serverType = serverStarted[0];
            } else {
                global.serverType = ServerType.CENTRAL_SERVER;
            }
            await this.logDuration(startTimeGlobalMillis, `${serverStarted.join(', ')} server has been started successfully`, ServerAction.BOOTSTRAP_STARTUP);
        } catch (error) {
            Logging.logConsoleError(error);
            global.database && await Logging.logError({
                action: ServerAction.BOOTSTRAP_STARTUP,
                module: MODULE_NAME, method: 'start',
                message: `Unexpected exception in ${serverStarted.join(', ')}`,
                detailedMessages: { error: error.stack }
            });
        }
    }

    private static async logAndGetStartTimeMillis(logMessage: string): Promise<number> {
        const timeStartMillis = Date.now();
        Logging.logConsoleDebug(logMessage);
        if (global.database) {
            await Logging.logInfo({
                action: ServerAction.STARTUP,
                module: MODULE_NAME, method: 'start',
                message: logMessage
            });
        }
        return timeStartMillis;
    }

    private static async logDuration(timeStartMillis: number, logMessage: string, action: ServerAction = ServerAction.STARTUP): Promise<void> {
        const timeDurationSecs = Utils.createDecimal(Date.now() - timeStartMillis).div(1000).toNumber();
        logMessage = `${logMessage} in ${timeDurationSecs} secs`;
        Logging.logConsoleDebug(logMessage);
        if (global.database) {
            await Logging.logInfo({
                action,
                module: MODULE_NAME, method: 'start',
                message: logMessage
            });
        }
    }

    private static async startServer(): Promise<ServerType[]> {
        const serverTypes: ServerType[] = [];
        try {
            // -------------------------------------------------------------------------
            // REST Server (Front-End)
            // -------------------------------------------------------------------------
            if (Bootstrap.centralSystemRestConfig) {
                // Create the server
                if (!Bootstrap.centralRestServer) {
                    Bootstrap.centralRestServer = new RestServer(Bootstrap.centralSystemRestConfig);
                }
                // Start it
                Bootstrap.centralRestServer.start();
                serverTypes.push(ServerType.REST_SERVER);
            }
        } catch (error) {
            Logging.logConsoleError(error.stack);
            await Logging.logError({
                action: ServerAction.STARTUP,
                module: MODULE_NAME, method: 'startServers',
                message: `Unexpected exception in ${serverTypes.join(', ')}: ${error?.message as string}`,
                detailedMessages: { error: error?.stack }
            });
        }
        // Batch server only
        if (Utils.isEmptyArray(serverTypes)) {
            serverTypes.push(ServerType.BATCH_SERVER);
        }
        return serverTypes;
    }
}

// Start
Bootstrap.start().catch((error) => { Logging.logConsoleError(error.stack); });
