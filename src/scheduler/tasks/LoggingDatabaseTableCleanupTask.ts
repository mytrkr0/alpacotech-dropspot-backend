import { LoggingDatabaseTableCleanupTaskConfig, TaskConfig } from '../../types/TaskConfig';

import { LockEntity } from '../../types/Locking';
import LockingManager from '../../locking/LockingManager';
import LogStorage from '../../storage/mongodb/LogStorage';
import Logging from '../../utils/Logging';
import { ServerAction } from '../../types/Server';
import global from './../../types/GlobalType';
import moment from 'moment';
import SchedulerTask from '../SchedulerTask';

const MODULE_NAME = 'LoggingDatabaseTableCleanupTask';

export default class LoggingDatabaseTableCleanupTask extends SchedulerTask {
  public async beforeTaskRun(config: TaskConfig): Promise<void> {
    await this.deleteLogs(config);

  }

  public async processTask(config: LoggingDatabaseTableCleanupTaskConfig): Promise<void> {

    await this.deleteLogs(config);
  }

  private async deleteLogs(config: LoggingDatabaseTableCleanupTaskConfig) {
    // Get the lock
    const logsCleanUpLock = LockingManager.createExclusiveLock(LockEntity.LOG, 'cleanup');
    if (await LockingManager.acquire(logsCleanUpLock)) {
      try {
        const lastLogMDB = global.database.getCollection<any>('logs').find({})
          .sort({ timestamp: -1 })
          .skip(10 * 1000 * 1000)
          .limit(1)
          .project({ timestamp: 1 });
        const lastLog = await lastLogMDB.toArray();
        let deleteUpToDate: Date;
        if (lastLog.length > 0) {
          deleteUpToDate = lastLog[0].timestamp as Date;
        } else {
          deleteUpToDate = moment().subtract(config.retentionPeriodWeeks, 'w').toDate();
        }
        // Delete
        const result = await LogStorage.deleteLogs(deleteUpToDate);
        if (result.acknowledged) {
          await Logging.logInfo({
            action: ServerAction.LOGS_CLEANUP,
            module: MODULE_NAME, method: 'deleteLogs',
            message: `${result.deletedCount} Log(s) have been deleted before '${moment(deleteUpToDate).format('DD/MM/YYYY h:mm A')}'`
          });
        } else {
          await Logging.logError({
            action: ServerAction.LOGS_CLEANUP,
            module: MODULE_NAME, method: 'deleteLogs',
            message: `An error occurred when deleting Logs before '${moment(deleteUpToDate).format('DD/MM/YYYY h:mm A')}'`,
            detailedMessages: { result }
          });
        }
      } catch (error) {
        await Logging.logActionExceptionMessage(ServerAction.LOGS_CLEANUP, error);
      } finally {
        await LockingManager.release(logsCleanUpLock);
      }
    }
  }
}
