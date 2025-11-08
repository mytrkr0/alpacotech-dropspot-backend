import LockingHelper from "../locking/LockingHelper";
import LockingManager from "../locking/LockingManager";
import AsyncTaskStorage from "../storage/mongodb/AsyncTaskStorage";
import AsyncTask, { AsyncTasks, AsyncTaskStatus } from "../types/AsyncTask";
import AsyncTaskConfiguration from "../types/configuration/AsyncTaskConfiguration";
import { ActionsResponse, DatabaseDocumentChange } from "../types/GlobalType";
import { ServerAction } from "../types/Server";
import Constants from "../utils/Constants";
import Logging from "../utils/Logging";
import Utils from "../utils/Utils";
import AbstractAsyncTask from "./AsyncTask";


const MODULE_NAME = 'AsyncTaskManager';

export default class AsyncTaskManager {
  private static asyncTaskConfig: AsyncTaskConfiguration;

  public static async init(asyncTaskConfig: AsyncTaskConfiguration): Promise<void> {
    // Keep the conf
    AsyncTaskManager.asyncTaskConfig = asyncTaskConfig;
    // Turn all Running task to Pending
    await AsyncTaskStorage.updateRunningAsyncTaskToPending();
    // First run
    AsyncTaskManager.handleAsyncTasks().catch((error) => {
      Logging.logPromiseError(error);
    });
    // Listen to DB events
    await global.database.watchDatabaseCollection('asynctasks',
      (documentID: unknown, documentChange: DatabaseDocumentChange, document: unknown) => {
        if (documentChange === DatabaseDocumentChange.UPDATE ||
          documentChange === DatabaseDocumentChange.INSERT) {
          // Check status
          if (document['status'] === AsyncTaskStatus.PENDING) {
            // Trigger the Async Framework
            AsyncTaskManager.handleAsyncTasks().catch((error) => {
              Logging.logPromiseError(error);
            });
          }
        }
      }
    );
  }

  public static async handleAsyncTasks(): Promise<void> {
    let failedToAcquireLock = false;
    await Logging.logDebug({
      action: ServerAction.ASYNC_TASK,
      module: MODULE_NAME, method: 'handleAsyncTasks',
      message: 'Checking asynchronous task to process...'
    });
    const processedTask: ActionsResponse = {
      inError: 0,
      inSuccess: 0,
    };
    const startTime = new Date().getTime();
    // Handle number of instances
    let nbrTasksInParallel = 1;
    if (this.asyncTaskConfig.nbrTasksInParallel > 0) {
      nbrTasksInParallel = this.asyncTaskConfig.nbrTasksInParallel;
    }
    // Get the tasks
    const asyncTasks = await AsyncTaskStorage.getAsyncTasks(
      { status: AsyncTaskStatus.PENDING }, Constants.DB_PARAMS_MAX_LIMIT);
    // Process them
    if (!Utils.isEmptyArray(asyncTasks.result)) {
      await Logging.logInfo({
        action: ServerAction.ASYNC_TASK,
        module: MODULE_NAME, method: 'handleAsyncTasks',
        message: `${asyncTasks.result.length} asynchronous task(s) are going to be processed...`
      });
      await Promise.map(asyncTasks.result,
        async (asyncTask: AsyncTask) => {
          // Tasks
          const abstractAsyncTask = await AsyncTaskManager.createTask(asyncTask);
          if (abstractAsyncTask) {
            // Get the lock
            const asyncTaskLock = await LockingHelper.acquireAsyncTaskLock(asyncTask.id);
            if (asyncTaskLock) {
              const startAsyncTaskTime = new Date().getTime();
              try {
                // Update the task
                asyncTask.execTimestamp = new Date();
                asyncTask.execHost = Utils.getHostName();
                asyncTask.status = AsyncTaskStatus.RUNNING;
                asyncTask.lastChangedOn = asyncTask.execTimestamp;
                await AsyncTaskStorage.saveAsyncTask(asyncTask);
                // Log
                await Logging.logInfo({
                  action: ServerAction.ASYNC_TASK,
                  module: MODULE_NAME, method: 'handleAsyncTasks',
                  message: `The Task '${asyncTask.name}~${abstractAsyncTask.getCorrelationID()}' is running...`
                });
                // Run
                await abstractAsyncTask.run();
                // Duration
                const asyncTaskTotalDurationSecs = Utils.truncTo((new Date().getTime() - startAsyncTaskTime) / 1000, 2);
                // Mark the task
                asyncTask.status = AsyncTaskStatus.SUCCESS;
                asyncTask.execDurationSecs = asyncTaskTotalDurationSecs;
                asyncTask.lastChangedOn = new Date();
                await AsyncTaskStorage.saveAsyncTask(asyncTask);
                processedTask.inSuccess++;
                // Log
                await Logging.logInfo({
                  action: ServerAction.ASYNC_TASK,
                  module: MODULE_NAME, method: 'handleAsyncTasks',
                  message: `The Task '${asyncTask.name}~${abstractAsyncTask.getCorrelationID()}' has been processed in ${asyncTaskTotalDurationSecs} secs`
                });
              } catch (error) {
                processedTask.inError++;
                // Update the task
                asyncTask.status = AsyncTaskStatus.ERROR;
                asyncTask.message = error.message;
                asyncTask.execDurationSecs = Utils.truncTo((new Date().getTime() - startAsyncTaskTime) / 1000, 2);
                asyncTask.lastChangedOn = new Date();
                await AsyncTaskStorage.saveAsyncTask(asyncTask);
                // Log error
                await Logging.logError({
                  module: MODULE_NAME, method: 'handleAsyncTasks',
                  action: ServerAction.ASYNC_TASK,
                  message: `Error while running the Task '${asyncTask.name}~${abstractAsyncTask.getCorrelationID()}': ${error.message as string}`,
                  detailedMessages: { error: error.stack, asyncTask }
                });
              } finally {
                // Release lock
                await LockingManager.release(asyncTaskLock);
              }
            } else {
              failedToAcquireLock = true;
            }
          }
        },
        { concurrency: nbrTasksInParallel });
      // Log result
      const totalDurationSecs = Utils.truncTo((new Date().getTime() - startTime) / 1000, 2);
      void Logging.logActionsResponse(ServerAction.ASYNC_TASK,
        MODULE_NAME, 'handleAsyncTasks', processedTask,
        `{{inSuccess}} asynchronous task(s) were successfully processed in ${totalDurationSecs} secs`,
        `{{inError}} asynchronous task(s) failed to be processed in ${totalDurationSecs} secs`,
        `{{inSuccess}} asynchronous task(s) were successfully processed in ${totalDurationSecs} secs and {{inError}} failed`,
        'No asynchronous task to process'
      );
      // Do not retry right away when lock failed to be acquired (infinite loop), wait for the Job
      if (!failedToAcquireLock) {
        // Retrigger the Async Framework
        AsyncTaskManager.handleAsyncTasks().catch((error) => {
          Logging.logPromiseError(error);
        });
      }
    } else {
      await Logging.logDebug({
        action: ServerAction.ASYNC_TASK,
        module: MODULE_NAME, method: 'handleAsyncTasks',
        message: 'No asynchronous task to process'
      });
    }
  }

  private static async createTask(asyncTask: AsyncTask): Promise<AbstractAsyncTask> {
    const correlationID = Utils.generateShortNonUniqueID();
    switch (asyncTask.name) {
      //  case AsyncTasks.TASK:
      //    return new TaskAsyncTask(asyncTask, correlationID);
      default:
        await Logging.logError({
          action: ServerAction.ASYNC_TASK,
          module: MODULE_NAME, method: 'handleAsyncTasks',
          message: `The asynchronous task '${asyncTask.name}' is unknown`
        });
    }
    return null;
  }
}
