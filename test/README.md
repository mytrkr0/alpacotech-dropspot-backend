# Test Configuration

## Environment Variables

Testler için environment variable'ları ayarlamak için `.env.test` dosyası oluşturabilirsiniz.

### .env.test Dosyası Oluşturma

1. Proje root dizininde `.env.test` dosyası oluşturun:
   ```bash
   cp test/env.test.example .env.test
   ```

2. `.env.test` dosyasını düzenleyin ve test ortamınıza uygun değerleri girin.

### Örnek .env.test İçeriği

```env
# Test Environment
TEST_ENV=local

# Server Configuration
CENTRAL_SYSTEM_REST_PROTOCOL=http
CENTRAL_SYSTEM_REST_HOST=localhost
CENTRAL_SYSTEM_REST_PORT=8082

# Storage Configuration
STORAGE_IMPLEMENTATION=mongodb
STORAGE_HOST=localhost
STORAGE_PORT=27017
STORAGE_DATABASE=dropspot-test
STORAGE_URI=mongodb://localhost:27017/dropspot-test

# Admin Credentials (for testing)
ADMIN_USERNAME=admin@test.com
ADMIN_PASSWORD=Admin123!

# JWT Configuration
USER_TOKEN_KEY=TestSecretKeyForJWT

# Axios Configuration
AXIOS_TIMEOUT_SECS=30
AXIOS_RETRIES=0

# Trace Logs
TRACE_LOGS=false
```

### Alternatif: test/config/{env}.json

Environment variable'lar yerine `test/config/local.json` (veya `development.json`, `production.json`) dosyası da kullanılabilir.

### Öncelik Sırası

1. System environment variables
2. `.env.test` dosyası (jest-setup.ts tarafından yüklenir)
3. `test/config/{env}.json` dosyası
4. Default değerler (test/config.js)

### Notlar

- `.env.test` dosyası `.gitignore`'da zaten ignore edilmiş, güvenle kullanabilirsiniz
- `dotenv` paketi `package.json`'a eklenmiştir, `npm install` çalıştırın
- `.env.test` dosyası yoksa testler mevcut config sistemi ile çalışmaya devam eder
