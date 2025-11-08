const convict = require('convict');
const fs = require('fs');

// Define a schema
const config = convict({
  env: {
    doc: 'The test environment.',
    format: ['local', 'production', 'development'],
    default: 'local',
    env: 'TEST_ENV'
  },
  trace_logs: {
    doc: 'Set to true to trace communication with servers',
    format: Boolean,
    default: 'false',
    env: 'TRACE_LOGS'
  },
  Crypto: {
    key: {
      doc: 'Crypto key',
      format: String,
      default: '',
      env: 'CRYPTO_KEY'
    },
    algorithm: {
      doc: 'Crypto algorithm',
      format: String,
      default: '',
      env: 'CRYPTO_ALGORITHM'
    }
  },
  CentralSystemServer: {
    protocol: {
      doc: 'The Central System Server protocol.',
      format: ['http', 'https'],
      default: 'http',
      env: 'CENTRAL_SYSTEM_SERVER_PROTOCOL'
    },
    host: {
      doc: 'The Central System Server host address.',
      format: String,
      default: 'localhost',
      env: 'CENTRAL_SYSTEM_SERVER_HOST'
    },
    port: {
      doc: 'The Central System Server port.',
      format: 'port',
      default: 8082,
      env: 'CENTRAL_SYSTEM_SERVER_PORT'
    }
  },
  CentralSystemRestService: {
    protocol: {
      doc: 'The Central System REST Service protocol.',
      format: ['http', 'https'],
      default: 'http',
      env: 'CENTRAL_SYSTEM_REST_PROTOCOL'
    },
    host: {
      doc: 'The Central System REST Service host address.',
      format: String,
      default: 'localhost',
      env: 'CENTRAL_SYSTEM_REST_HOST'
    },
    port: {
      doc: 'The Central System REST Service port.',
      format: 'port',
      default: 8082,
      env: 'CENTRAL_SYSTEM_REST_PORT'
    },
    userTokenKey: {
      doc: 'User token key for JWT',
      format: String,
      default: 'YourSecretKey',
      env: 'USER_TOKEN_KEY'
    },
    userTokenLifetimeHours: {
      doc: 'User token lifetime in hours',
      format: 'int',
      default: 12,
      env: 'USER_TOKEN_LIFETIME_HOURS'
    },
    userDemoTokenLifetimeDays: {
      doc: 'User demo token lifetime in days',
      format: 'int',
      default: 365,
      env: 'USER_DEMO_TOKEN_LIFETIME_DAYS'
    },
    userTechnicalTokenLifetimeDays: {
      doc: 'User technical token lifetime in days',
      format: 'int',
      default: 365,
      env: 'USER_TECHNICAL_TOKEN_LIFETIME_DAYS'
    },
    passwordWrongNumberOfTrial: {
      doc: 'Number of wrong password trials allowed',
      format: 'int',
      default: 3,
      env: 'PASSWORD_WRONG_NUMBER_OF_TRIAL'
    },
    passwordBlockedWaitTimeMin: {
      doc: 'Password blocked wait time in minutes',
      format: 'int',
      default: 5,
      env: 'PASSWORD_BLOCKED_WAIT_TIME_MIN'
    },
    captchaSecretKey: {
      doc: 'Captcha secret key',
      format: String,
      default: 'YourCaptchaSecretKey',
      env: 'CAPTCHA_SECRET_KEY'
    },
    captchaScore: {
      doc: 'Captcha score threshold',
      format: Number,
      default: 0.25,
      env: 'CAPTCHA_SCORE'
    },
    debug: {
      doc: 'Debug mode',
      format: Boolean,
      default: false,
      env: 'CENTRAL_SYSTEM_REST_DEBUG'
    }
  },
  CentralSystemFrontEnd: {
    protocol: {
      doc: 'The Central System Front End protocol.',
      format: ['http', 'https'],
      default: 'http',
      env: 'CENTRAL_SYSTEM_FRONTEND_PROTOCOL'
    },
    host: {
      doc: 'The Central System Front End host address.',
      format: String,
      default: 'localhost',
      env: 'CENTRAL_SYSTEM_FRONTEND_HOST'
    },
    port: {
      doc: 'The Central System Front End port.',
      format: 'port',
      default: 80,
      env: 'CENTRAL_SYSTEM_FRONTEND_PORT'
    }
  },
  AsyncTask: {
    active: {
      doc: 'Async task active flag',
      format: Boolean,
      default: true,
      env: 'ASYNC_TASK_ACTIVE'
    },
    nbrTasksInParallel: {
      doc: 'Number of tasks in parallel',
      format: 'int',
      default: 4,
      env: 'ASYNC_TASK_NBR_TASKS_IN_PARALLEL'
    }
  },
  Seed: {
    projectStarted: {
      doc: 'Project started timestamp',
      format: String,
      default: '202511072000',
      env: 'SEED_PROJECT_STARTED'
    },
    gitURL: {
      doc: 'Git repository URL',
      format: String,
      default: 'https://github.com/mytrkr0/alpacotech-dropspot-backend.git',
      env: 'SEED_GIT_URL'
    },
    firstCommitTimestamp: {
      doc: 'First commit timestamp',
      format: String,
      default: '1731000000',
      env: 'SEED_FIRST_COMMIT_TIMESTAMP'
    },
    combinedFields: {
      doc: 'Combined fields for seed generation',
      format: String,
      default: 'https://github.com/mytrkr0/alpacotech-dropspot-backend.git|1731000000|202511081000',
      env: 'SEED_COMBINED_FIELDS'
    },
    sha256FirstTwelve: {
      doc: 'SHA256 first twelve characters',
      format: String,
      default: '123456789012',
      env: 'SEED_SHA256_FIRST_TWELVE'
    },
    seed: {
      doc: 'Seed value',
      format: String,
      default: '123456789012',
      env: 'SEED'
    }
  },
  Storage: {
    implementation: {
      doc: 'DB type',
      format: String,
      default: 'mongodb',
      env: 'STORAGE_IMPLEMENTATION'
    },
    host: {
      doc: 'host name',
      format: String,
      default: 'localhost',
      env: 'STORAGE_HOST'
    },
    uri: {
      doc: 'connection string URI',
      format: String,
      default: '',
      env: 'STORAGE_URI'
    },
    port: {
      doc: 'port number',
      format: 'port',
      default: 27017,
      env: 'STORAGE_PORT'
    },
    user: {
      doc: 'user name',
      format: String,
      default: '',
      env: 'STORAGE_USER'
    },
    password: {
      doc: 'password',
      format: String,
      default: '',
      env: 'STORAGE_PASSWORD'
    },
    database: {
      doc: 'db name',
      format: String,
      default: 'tds-db',
      env: 'STORAGE_DATABASE'
    },
    poolSize: {
      doc: 'pool size',
      format: Number,
      default: 500,
      env: 'STORAGE_POOL_SIZE'
    },
    replicaSet: {
      doc: 'replica set name',
      format: String,
      default: 'rs0',
      env: 'STORAGE_REPLICA_SET'
    },
    retryWrites: {
      doc: 'retry writes',
      format: Boolean,
      default: true,
      env: 'STORAGE_RETRY_WRITES'
    }
  },
  Company: {
    name: {
      doc: 'Company name',
      format: String,
      default: 'Alpacotech Dropspot',
      env: 'COMPANY_NAME'
    },
    url: {
      doc: 'Company URL',
      format: String,
      default: 'https://alpacotech.com',
      env: 'COMPANY_URL'
    },
    logo: {
      doc: 'Company logo URL',
      format: String,
      default: 'https://alpacotech.com/logo.png',
      env: 'COMPANY_LOGO'
    },
    playerBaseUrl: {
      doc: 'Player base URL',
      format: String,
      default: 'https://alpacotech.com/player',
      env: 'COMPANY_PLAYER_BASE_URL'
    }
  },
  Axios: {
    retries: {
      doc: 'Axios HTTP client re-connection max retries.',
      format: 'int',
      default: 0,
      env: 'AXIOS_RETRIES'
    },
    timeoutSecs: {
      doc: 'Axios HTTP client connection timeout in seconds',
      format: 'int',
      default: 30,
      env: 'AXIOS_TIMEOUT_SECS'
    }
  },
  Authorization: {
    debug: {
      doc: 'Authorization debug mode',
      format: Boolean,
      default: false,
      env: 'AUTHORIZATION_DEBUG'
    }
  },
  Migration: {
    active: {
      doc: 'Migration active flag',
      format: Boolean,
      default: true,
      env: 'MIGRATION_ACTIVE'
    }
  },
  Scheduler: {
    active: {
      doc: 'Scheduler active flag',
      format: Boolean,
      default: false,
      env: 'SCHEDULER_ACTIVE'
    },
    tasks: {
      doc: 'Scheduler tasks',
      format: Array,
      default: [],
      env: 'SCHEDULER_TASKS'
    }
  },
  Trace: {
    traceIngressHttp: {
      doc: 'Trace ingress HTTP',
      format: Boolean,
      default: false,
      env: 'TRACE_INGRESS_HTTP'
    },
    traceEgressHttp: {
      doc: 'Trace egress HTTP',
      format: Boolean,
      default: false,
      env: 'TRACE_EGRESS_HTTP'
    },
    traceDatabase: {
      doc: 'Trace database',
      format: Boolean,
      default: false,
      env: 'TRACE_DATABASE'
    },
    traceNotification: {
      doc: 'Trace notification',
      format: Boolean,
      default: true,
      env: 'TRACE_NOTIFICATION'
    }
  },
  Logging: {
    logLevel: {
      doc: 'Log level',
      format: String,
      default: 'D',
      env: 'LOGGING_LOG_LEVEL'
    }
  }
});

// Load environment dependent configuration
const env = config.get('env');
const fileName = './test/config/' + env + '.json';

if (fs.existsSync(fileName)) {
  config.loadFile(fileName);
}

// Perform validation
config.validate({
  allowed: 'strict'
});

module.exports = config;
