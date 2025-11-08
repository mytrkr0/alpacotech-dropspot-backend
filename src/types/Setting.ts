import CreatedUpdatedProps from './CreatedUpdatedProps';

export enum TechnicalSettings {
  CRYPTO = 'crypto',
  USER = 'user',
  TASK = 'task',
}

export enum SettingIdentifier {
  CRYPTO = 'crypto',
  USER = 'user',
  TASK = 'task',
}

export interface Setting extends CreatedUpdatedProps {
  id?: string;
  identifier: SettingIdentifier;
  sensitiveData?: string[];
  backupSensitiveData?: Record<string, unknown>;
  category?: 'business' | 'technical';
}

export interface SettingDB extends CreatedUpdatedProps, Setting {
  content: SettingDBContent;
}

export interface SettingLink {
  id: string;
  name: string;
  description: string;
  role: string;
  url: string;
}

export interface SettingDBContent {
  type: CryptoSettingsType | TaskSettingsType;
  crypto?: CryptoSetting;
  task?: TaskSetting;
}



export enum CryptoSettingsType {
  CRYPTO = 'crypto'
}

export interface CryptoSettings extends Setting {
  identifier: SettingIdentifier.CRYPTO;
  type: CryptoSettingsType;
  crypto: CryptoSetting;
}

export interface CryptoKeyProperties {
  blockCypher: string;
  blockSize: number;
  operationMode: string;
}

export interface CryptoSetting {
  key: string;
  keyProperties: CryptoKeyProperties;
  formerKey?: string;
  formerKeyProperties?: CryptoKeyProperties;
  migrationToBeDone?: boolean;
}

export enum UserSettingsType {
  USER = 'user',
}

export enum TaskSettingsType {
  TASK = 'task',
}

export interface TaskSettings extends Setting {
  identifier: SettingIdentifier.TASK;
  type: TaskSettingsType;
  task?: TaskSetting;
}

export interface TaskSetting {
  disableAllTasks?: boolean;
  disableTasksInEnv?: string[];
}
