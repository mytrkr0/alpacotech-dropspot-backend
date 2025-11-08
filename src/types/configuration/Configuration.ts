import AsyncTaskConfiguration from './AsyncTaskConfiguration';
import AuthorizationConfiguration from './AuthorizationConfiguration';
import AxiosConfiguration from './AxiosConfiguration';
import CentralSystemFrontEndConfiguration from './CentralSystemFrontEndConfiguration';
import CentralSystemRestServiceConfiguration from './CentralSystemRestServiceConfiguration';
import CentralSystemServerConfiguration from './CentralSystemServerConfiguration';
import CryptoConfiguration from './CryptoConfiguration';
import HealthCheckConfiguration from './HealthCheckConfiguration';
import LocalesConfiguration from './LocalesConfiguration';
import LogConfiguration from './LogConfiguration';
import MigrationConfiguration from './MigrationConfiguration';
import SchedulerConfiguration from './SchedulerConfiguration';
import StorageConfiguration from './StorageConfiguration';
import TraceConfiguration from './TraceConfiguration';
import SeedConfiguration from './SeedConfiguration';


export interface Configuration {
  Crypto: CryptoConfiguration;
  CentralSystemServer: CentralSystemServerConfiguration;
  CentralSystemRestService: CentralSystemRestServiceConfiguration;
  CentralSystemFrontEnd: CentralSystemFrontEndConfiguration;
  Storage: StorageConfiguration;

  Authorization: AuthorizationConfiguration;
  Locales?: LocalesConfiguration;
  Scheduler: SchedulerConfiguration;
  AsyncTask: AsyncTaskConfiguration;
  Logging: LogConfiguration;
  HealthCheck?: HealthCheckConfiguration;
  Migration?: MigrationConfiguration;
  Axios?: AxiosConfiguration;
  Trace?: TraceConfiguration;
  Seed?: SeedConfiguration;
}

export type ConfigurationSection = CryptoConfiguration | CentralSystemServerConfiguration | CentralSystemRestServiceConfiguration | CentralSystemFrontEndConfiguration | StorageConfiguration | AuthorizationConfiguration | SchedulerConfiguration | LocalesConfiguration | LogConfiguration | HealthCheckConfiguration | MigrationConfiguration | AxiosConfiguration | SeedConfiguration;
