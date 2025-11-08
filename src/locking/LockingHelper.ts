import Lock, { LockEntity } from '../types/Locking';
import LockingManager from './LockingManager';


export default class LockingHelper {
    public static async acquireAsyncTaskLock(asyncTaskID: string): Promise<Lock | null> {
        const lock = LockingManager.createExclusiveLock(LockEntity.ASYNC_TASK, asyncTaskID, 15 * 60);
        if (!(await LockingManager.acquire(lock))) {
            return null;
        }
        return lock;
    }

    public static async acquireScheduledTaskLock(scheduledTaskName: string): Promise<Lock | null> {
        const lock = LockingManager.createExclusiveLock(LockEntity.SCHEDULER_TASK, scheduledTaskName, 15 * 60);
        if (!(await LockingManager.acquire(lock))) {
            return null;
        }
        return lock;
    }

    public static async acquireAsyncTaskManagerLock(): Promise<Lock | null> {
        const lock = LockingManager.createExclusiveLock(LockEntity.ASYNC_TASK_MANAGER, 'async-task-manager', 15 * 60);
        if (!(await LockingManager.acquire(lock))) {
            return null;
        }
        return lock;
    }

    public static async acquireDropJoinLock(dropID: string, userID: string): Promise<Lock | null> {
        const lock = LockingManager.createExclusiveLock(LockEntity.DROP, `join-${dropID}-${userID}`, 60);
        if (!(await LockingManager.acquire(lock))) {
            return null;
        }
        return lock;
    }

    public static async acquireDropClaimLock(dropID: string, userID: string): Promise<Lock | null> {
        const lock = LockingManager.createExclusiveLock(LockEntity.DROP, `claim-${dropID}-${userID}`, 60);
        if (!(await LockingManager.acquire(lock))) {
            return null;
        }
        return lock;
    }
}
