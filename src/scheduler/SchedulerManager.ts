import SchedulerConfiguration, { SchedulerTaskConfiguration } from '../types/configuration/SchedulerConfiguration';
import AsyncTaskCheckTask from './tasks/AsyncTaskCheckTask';
import Logging from '../utils/Logging';
import LoggingDatabaseTableCleanupTask from './tasks/LoggingDatabaseTableCleanupTask';
import MigrateSensitiveDataTask from './tasks/MigrateSensitiveDataTask';

import SchedulerTask from './SchedulerTask';
import { ServerAction } from '../types/Server';

import cron from 'node-cron';

const MODULE_NAME = 'SchedulerManager';

export default class SchedulerManager {
  private static schedulerConfig: SchedulerConfiguration;

  public static async init(schedulerConfig: SchedulerConfiguration): Promise<void> {
    // Keep the conf
    SchedulerManager.schedulerConfig = schedulerConfig;
    // Log
    await Logging.logInfo({
      action: ServerAction.SCHEDULER,
      module: MODULE_NAME, method: 'init',
      message: 'The Scheduler is active'
    });
    // Yes: init
    for (const task of SchedulerManager.schedulerConfig.tasks) {
      // Active?
      if (!task.active) {
        await Logging.logWarning({
          action: ServerAction.SCHEDULER,
          module: MODULE_NAME, method: 'init',
          message: `The task '${task.name}' is inactive`
        });
        continue;
      }
      const schedulerTask = await SchedulerManager.createTask(task.name);
      if (schedulerTask) {
        // Register task to cron engine
        cron.schedule(task.periodicity, () => SchedulerManager.runTask(schedulerTask, task));
        await Logging.logInfo({
          action: ServerAction.SCHEDULER,
          module: MODULE_NAME, method: 'init',
          message: `The task '${task.name}' has been scheduled with periodicity ''${task.periodicity}'`
        });
      }
    }
  }

  private static runTask(task: SchedulerTask, taskConfiguration: SchedulerTaskConfiguration): void {
    // Set default config
    if (!taskConfiguration.config) {
      taskConfiguration.config = {};
    }
    // Do not wait for the task result
    void task.run(taskConfiguration.name, taskConfiguration.config);
  }

  private static async createTask(name: string): Promise<SchedulerTask> {
    // Tasks
    switch (name) {
      case 'AsyncTaskCheckTask':
        return new AsyncTaskCheckTask();
      case 'LoggingDatabaseTableCleanupTask':
        return new LoggingDatabaseTableCleanupTask();
      case 'MigrateSensitiveDataTask':
        return new MigrateSensitiveDataTask();

      default:
        await Logging.logError({
          action: ServerAction.SCHEDULER,
          module: MODULE_NAME, method: 'createTask',
          message: `The task '${name}' is unknown`
        });
    }
  }
}
