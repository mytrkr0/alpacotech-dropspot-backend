import AsyncTaskConfiguration from '../types/configuration/AsyncTaskConfiguration';
import AuthorizationConfiguration from '../types/configuration/AuthorizationConfiguration';
import AxiosConfiguration from '../types/configuration/AxiosConfiguration';
import CentralSystemFrontEndConfiguration from '../types/configuration/CentralSystemFrontEndConfiguration';
import CentralSystemRestServiceConfiguration from '../types/configuration/CentralSystemRestServiceConfiguration';
import CentralSystemServerConfiguration from '../types/configuration/CentralSystemServerConfiguration';
import { Configuration as ConfigurationData } from '../types/configuration/Configuration';
import ConfigurationValidatorStorage from '../storage/validator/ConfigurationValidatorStorage';
import Constants from './Constants';
import CryptoConfiguration from '../types/configuration/CryptoConfiguration';
import LogConfiguration from '../types/configuration/LogConfiguration';
import MigrationConfiguration from '../types/configuration/MigrationConfiguration';
import SchedulerConfiguration from '../types/configuration/SchedulerConfiguration';
import StorageConfiguration from '../types/configuration/StorageConfiguration';
import TraceConfiguration from '../types/configuration/TraceConfiguration';
import chalk from 'chalk';
import fs from 'fs';
import global from './../types/GlobalType';
import SeedConfiguration from '../types/configuration/SeedConfiguration';

const MODULE_NAME = 'Configuration';

export default class Configuration {
  private static config: ConfigurationData;

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  private constructor() { }

  public static getCryptoConfig(): CryptoConfiguration {
    const crypto = Configuration.getConfig().Crypto;
    if (!Configuration.isUndefined('Crypto', crypto)) {
      return crypto;
    }
  }

  public static getSeedConfig(): SeedConfiguration {
    const seed = Configuration.getConfig().Seed;
    if (!Configuration.isUndefined('Seed', seed)) {
      return seed;
    }
  }

  public static getSchedulerConfig(): SchedulerConfiguration {
    const scheduler = Configuration.getConfig().Scheduler;
    if (!Configuration.isUndefined('Scheduler', scheduler)) {
      return scheduler;
    }
  }

  public static getAsyncTaskConfig(): AsyncTaskConfiguration {
    const asyncTask = Configuration.getConfig().AsyncTask;
    if (!Configuration.isUndefined('AsyncTask', asyncTask)) {
      return asyncTask;
    }
  }

  public static getAuthorizationConfig(): AuthorizationConfiguration {
    const authorization = Configuration.getConfig().Authorization;
    if (!Configuration.isUndefined('Authorization', authorization)) {
      return authorization;
    }
  }

  public static getCentralSystemRestServiceConfig(): CentralSystemRestServiceConfiguration {
    const centralSystemRestService = Configuration.getConfig().CentralSystemRestService;
    if (!Configuration.isUndefined('CentralSystemRestService', centralSystemRestService)) {
      if (Configuration.isUndefined('CentralSystemRestService.captchaScore', centralSystemRestService.captchaScore)) {
        centralSystemRestService.captchaScore = 0.25;
      }
      return centralSystemRestService;
    }
  }


  public static getCentralSystemRestServerConfig(): CentralSystemServerConfiguration {
    const centralSystemServer = Configuration.getConfig().CentralSystemServer;
    if (!Configuration.isUndefined('CentralSystemServer', centralSystemServer)) {
      return centralSystemServer;
    }
  }

  public static getCentralSystemFrontEndConfig(): CentralSystemFrontEndConfiguration {
    const centralSystemFrontEnd = Configuration.getConfig().CentralSystemFrontEnd;
    if (!Configuration.isUndefined('CentralSystemFrontEnd', centralSystemFrontEnd)) {
      return centralSystemFrontEnd;
    }
  }

  public static getStorageConfig(): StorageConfiguration {
    const storage = Configuration.getConfig().Storage;
    if (!Configuration.isUndefined('Storage', storage)) {
      return storage;
    }
  }

  public static getLogConfig(): LogConfiguration {
    const log = Configuration.getConfig().Logging;
    if (!Configuration.isUndefined('Logging', log)) {
      return log;
    }
  }

  public static getMigrationConfig(): MigrationConfiguration {
    const migration = Configuration.getConfig().Migration;
    if (!Configuration.isUndefined('Migration', migration)) {
      if (Configuration.isUndefined('Migration.active', Configuration.getConfig().Migration.active)) {
        migration.active = false;
      }
      return migration;
    }
  }

  public static getAxiosConfig(): AxiosConfiguration {
    const axios = Configuration.getConfig().Axios;
    if (!Configuration.isUndefined('Axios', axios)) {
      if (Configuration.isUndefined('Axios.timeoutSecs', axios.timeoutSecs)) {
        axios.timeoutSecs = Constants.AXIOS_DEFAULT_TIMEOUT_SECS;
      }
      if (Configuration.isUndefined('Axios.retries', axios.retries)) {
        axios.retries = 0;
      }
      return axios;
    }
  }

  public static getTraceConfig(): TraceConfiguration {
    let trace = Configuration.getConfig().Trace;
    if (Configuration.isUndefined('Trace', trace)) {
      trace = {
        traceIngressHttp: false,
        traceEgressHttp: false,
        traceDatabase: false,
      };
    }
    if (Configuration.isUndefined('Trace.traceIngressHttp', trace.traceIngressHttp)) {
      trace.traceIngressHttp = false;
    }
    if (Configuration.isUndefined('Trace.traceEgressHttp', trace.traceEgressHttp)) {
      trace.traceEgressHttp = false;
    }
    if (Configuration.isUndefined('Trace.traceDatabase', trace.traceDatabase)) {
      trace.traceDatabase = false;
    }
    return trace;
  }

  private static getConfig(): ConfigurationData {
    if (!Configuration.config) {
      let configurationPath: string;
      if (process.env.SERVER_ROLE) {
        configurationPath = `${global.appRoot}/assets/config_` + process.env.SERVER_ROLE + '.json'; // Dev environment only
      } else if (fs.existsSync('/config/config.json')) {
        configurationPath = '/config/config.json'; // K8s Environment
      } else {
        configurationPath = `${global.appRoot}/assets/config.json`; // AWS ECS environment only
      }
      const configuration = JSON.parse(fs.readFileSync(configurationPath, 'utf8')) as ConfigurationData;
      Configuration.config = ConfigurationValidatorStorage.getInstance().validateConfigurationSave(configuration);
    }
    return Configuration.config;
  }

  // Dup method: Avoid circular deps with Utils class
  private static isUndefined(name: string, value: any): boolean {
    if (typeof value === 'undefined') {
      console.error(chalk.yellow(`[Warning] Missing property '${name}' in config.json`));
      return true;
    }
    return false;
  }

  // Dup method: Avoid circular deps with Utils class
  private static isEmptyArray(array: any): boolean {
    if (!array) {
      return true;
    }
    if (Array.isArray(array) && array.length > 0) {
      return false;
    }
    return true;
  }
}
