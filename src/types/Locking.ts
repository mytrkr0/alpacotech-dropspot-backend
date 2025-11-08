
export default interface Lock {
    id?: string;
    entity: LockEntity;
    key: string;
    type: LockType;
    timestamp: Date;
    expirationDate?: Date;
    hostname: string;
}

export enum LockType {
    EXCLUSIVE = 'E'
}

export enum LockEntity {
    DATABASE = 'database',
    DATABASE_INDEX = 'database-index',
    USER = 'user',
    LOG = 'log',
    ASYNC_TASK = 'async-task',
    ASYNC_TASK_MANAGER = 'async-task-manager',
    SCHEDULER_TASK = 'scheduler-task',
    DROP = 'drop',
}
