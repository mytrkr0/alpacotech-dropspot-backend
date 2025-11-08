# Alpacotech DropSpot Backend

**Proje Başlangıç Tarihi:** 6 Kasım 2025 Perşembe 22:46

Alpacotech DropSpot, kullanıcıların "drop" adı verilen zamanlanmış etkinliklere katılabildiği, bekleme listesine girebildiği ve hak kazandığında tek seferlik claim kodları alabildiği bir backend API sistemidir.

## 📋 İçindekiler

1. [Proje Özeti ve Mimari](#1-proje-özeti-ve-mimari)
2. [Veri Modeli ve Endpoint Listesi](#2-veri-modeli-ve-endpoint-listesi)
3. [CRUD Modülü Açıklaması](#3-crud-modülü-açıklaması)
4. [Idempotency Yaklaşımı ve Transaction Yapısı](#4-idempotency-yaklaşımı-ve-transaction-yapısı)
5. [Kurulum Adımları](#5-kurulum-adımları)
6. [CI/CD Pipeline](#6-cicd-pipeline)
7. [Ekran Görüntüleri](#7-ekran-görüntüleri)
8. [Teknik Tercihler ve Kişisel Katkılar](#8-teknik-tercihler-ve-kişisel-katkılar)
9. [Seed Üretim Yöntemi ve Kullanımı](#9-seed-üretim-yöntemi-ve-kullanımı)

---

## 1. Proje Özeti ve Mimari

### 1.1 Proje Özeti

Alpacotech DropSpot Backend, RESTful API tabanlı bir Node.js/TypeScript uygulamasıdır. Sistem, kullanıcıların drop'lara katılımını, bekleme listesi yönetimini ve claim işlemlerini yönetir. Öncelik skoru (priority score) hesaplama mekanizması ile adil bir dağıtım sağlar.

### 1.2 Mimari Yapı

Sistem katmanlı mimari (layered architecture) kullanır:

- **Router Katmanı**: HTTP isteklerini karşılar ve route'ları yönetir
- **Service Katmanı**: İş mantığını uygular, validasyon ve yetkilendirme kontrolü yapar
- **Storage Katmanı**: MongoDB ile veritabanı işlemlerini yönetir
- **Authorization Katmanı**: Role-Based Access Control (RBAC) ile yetkilendirme sağlar
- **Locking Mekanizması**: Eşzamanlı işlemler için distributed locking

### 1.3 Teknoloji Stack

- **Runtime**: Node.js 22.9.0
- **Language**: TypeScript 4.8.4
- **Framework**: Express.js 4.18.2
- **Database**: MongoDB 4.11.0
- **Authentication**: JWT (jsonwebtoken 8.5.1)
- **Authorization**: role-acl 4.5.4
- **Validation**: AJV 8.11.0 (JSON Schema)
- **Build Tool**: Webpack 5.74.0

---

## 2. Veri Modeli ve Endpoint Listesi

### 2.1 Veri Modelleri

**Drop (Etkinlik)**: Drop bilgileri (id, title, description, startAt, claimStartAt, maxClaims, status)

**WaitList (Bekleme Listesi)**: Kullanıcıların drop'lara katılım bilgileri (id, timestamp, userID, dropID, priorityScore)

**ClaimData (Claim Bilgisi)**: Kullanıcıların claim işlemleri (id, waitListID, timestamp, userID, dropID, claimCode, priorityScore)

**User (Kullanıcı)**: Kullanıcı bilgileri (id, name, surname, email, role, status, locale, password, createdOn)

### 2.2 Endpoint Listesi

#### Authentication Endpoints
- `POST /v1/auth/signon` - Kullanıcı kaydı
- `POST /v1/auth/signin` - Kullanıcı girişi
- `GET /v1/auth/signout` - Kullanıcı çıkışı
- `POST /v1/auth/password/reset` - Şifre sıfırlama
- `GET /v1/auth/mail/check` - E-posta doğrulama
- `POST /v1/auth/mail/resend` - Doğrulama e-postası yeniden gönder
- `GET /v1/auth/eula` - Kullanım şartları
- `GET /v1/auth/eula/check` - Kullanım şartları kontrolü

#### Drop Endpoints (Public)
- `GET /v1/api/drops` - Drop listesi (filtreleme, sayfalama)
- `GET /v1/api/drops/:id` - Drop detayı
- `POST /v1/api/drops/:id/join` - Drop'a katıl (waitlist'e ekle)
- `POST /v1/api/drops/:id/leave` - Drop'tan ayrıl (waitlist'ten çıkar)
- `POST /v1/api/drops/:id/claim` - Drop'u claim et
- `GET /v1/api/drops/:id/claim/user` - Kullanıcının claim bilgisini getir
- `POST /v1/api/drops/:id/waitlist` - Drop'un waitlist'ini getir

#### Drop Endpoints (Admin)
- `POST /v1/api/drops` - Yeni drop oluştur
- `PUT /v1/api/drops/:id` - Drop güncelle
- `DELETE /v1/api/drops/:id` - Drop sil

#### User Endpoints
- `GET /v1/api/users` - Kullanıcı listesi
- `GET /v1/api/users/:id` - Kullanıcı detayı
- `POST /v1/api/users` - Kullanıcı oluştur (Admin)
- `PUT /v1/api/users/:id` - Kullanıcı güncelle
- `DELETE /v1/api/users/:id` - Kullanıcı sil (Admin)
- `GET /v1/api/users/:id/image` - Kullanıcı profil resmi

#### Log Endpoints
- `GET /v1/api/logs` - Log listesi
- `GET /v1/api/logs/:id` - Log detayı

---

## 3. CRUD Modülü Açıklaması

Tüm CRUD işlemleri katmanlı yapı ile gerçekleştirilir:

### 3.1 İşlem Akışı

**Create (Oluşturma)**: Router → Validator (JSON Schema) → Service (Yetkilendirme) → Storage (Database) → Log

**Read (Okuma)**: Router → Validator (Query) → Service (Yetkilendirme + Filtreleme) → Storage (Database) → Projected Fields

**Update (Güncelleme)**: Router → Validator (Body + ID) → Service (Yetkilendirme) → Storage (Upsert) → Log

**Delete (Silme)**: Router → Validator (ID) → Service (Yetkilendirme) → Storage (Delete) → Log

### 3.2 Özel İşlemler

**Join Drop**: Drop başlangıç kontrolü → Duplicate kontrolü → Distributed lock → Priority score hesaplama → Waitlist'e ekleme

**Leave Drop**: Waitlist'te olma kontrolü → Waitlist'ten çıkarma

**Claim Drop**: Claim zamanı kontrolü → Waitlist kontrolü → Duplicate claim kontrolü → Unique claim code oluşturma → Claim kaydı oluşturma → Waitlist'ten çıkarma → Drop status güncelleme

---

## 4. Idempotency Yaklaşımı ve Transaction Yapısı

### 4.1 Idempotency Yaklaşımı

Sistem idempotency için üç seviyede kontrol yapar:

**Database Level**: Upsert işlemleri ile unique identifier'lar kullanılır. MongoDB'de `_id` alanı unique'dir. Waitlist ve claim kayıtları için `dropID + userID` kombinasyonu unique olmalıdır.

**Application Level**: Duplicate kontrolü yapılır. Join işleminde kullanıcının zaten waitlist'te olup olmadığı kontrol edilir. Claim işleminde kullanıcının daha önce claim edip etmediği kontrol edilir ve varsa mevcut claim döndürülür.

**Locking Mekanizması**: Distributed lock ile race condition önlenir. Join işleminde lock alınır ve işlem tamamlandığında serbest bırakılır.

### 4.2 Transaction Yapısı

Sistem transaction yerine idempotency kontrolleri ve sıralı işlemler ile veri tutarlılığını sağlar. Claim işleminde: drop kontrolü → duplicate kontrolü → waitlist getirme → claim code oluşturma → claim kaydı → waitlist'ten çıkarma → drop status güncelleme adımları sırayla yapılır.

MongoDB'de atomic işlemler için `findOneAndUpdate` ile `upsert: true` kullanılır.

---

## 5. Kurulum Adımları

### 5.1 Backend Kurulumu

**Gereksinimler:**
- Node.js 22.9.0
- npm 10.8.3
- MongoDB 4.11.0+ (veya MongoDB Atlas)

**Adımlar:**

1. Repository'yi klonlayın:
```bash
git clone https://github.com/mytrkr0/alpacotech-dropspot-backend.git
cd alpacotech-dropspot-backend
```

2. Bağımlılıkları yükleyin:
```bash
npm install
```

3. Konfigürasyon dosyasını düzenleyin (`src/assets/config.json`):

```json
{
  "CentralSystemRestService": {
    "protocol": "http",
    "host": "localhost",
    "port": 8082,
    "userTokenKey": "YourSecretKey",
    "userTokenLifetimeHours": 12,
    "passwordWrongNumberOfTrial": 3,
    "passwordBlockedWaitTimeMin": 5,
    "debug": false
  },
  "Storage": {
    "implementation": "mongodb",
    "uri": "mongodb://localhost:27017/dropspot",
    "database": "dropspot",
    "poolSize": 500,
    "retryWrites": true
  },
  "Seed": {
    "projectStarted": "202511072000",
    "gitURL": "https://github.com/mytrkr0/alpacotech-dropspot-backend.git",
    "firstCommitTimestamp": "1731000000",
    "combinedFields": "https://github.com/mytrkr0/alpacotech-dropspot-backend.git|1731000000|202511081000",
    "sha256FirstTwelve": "123456789012",
    "seed": "123456789012"
  },
}
```

**Önemli Ayarlar:**
- `userTokenKey`: JWT token şifreleme için kullanılan secret key (güçlü bir değer seçin)
- `Storage.uri`: MongoDB connection string (local veya Atlas)
- `Storage.database`: Veritabanı adı
- `Seed.seed`: Priority score katsayıları için kullanılan seed değeri

4. Build işlemi:
```bash
npm run build:prod
```

5. Geliştirme modunda çalıştırma:
```bash
npm run start:dev:nodemon
```

6. Production modunda çalıştırma:
```bash
npm run start:prod
```

### 5.2 Frontend Kurulumu

Frontend aynı repository içinde `frontend/` klasöründe bulunmaktadır.

**Adımlar:**

1. Frontend klasörüne gidin:
```bash
cd frontend
```

2. Bağımlılıkları yükleyin:
```bash
npm install
```

3. Environment variable ayarlayın:
```bash
NEXT_PUBLIC_API_URL=http://localhost:8082/v1
```

4. Development server'ı başlatın:
```bash
npm run dev
```

Frontend varsayılan olarak `http://localhost:3000` adresinde çalışır.

### 5.3 Database Kurulumu

**MongoDB Local:**
1. MongoDB Community Edition'ı yükleyin
2. MongoDB'yi başlatın
3. Database ve koleksiyonlar otomatik oluşturulur (ilk kullanımda)

**MongoDB Atlas:**
1. MongoDB Atlas hesabı oluşturun
2. Cluster oluşturun.
3. Ip izinlerini düzenleyin
4. Veritabanı erişim kullanıcısı tanımlayın.
5. Connection string'i alın
6. `config.json` dosyasında `Storage.uri` alanını güncelleyin

### 5.4 Kullanıcı Aktivasyonu ve Bilinen Sınırlamalar

**Önemli Not:** Bu yazılım henüz tam kapasitede değildir ve geliştirme aşamasındadır. Bazı özellikler henüz otomatik olarak çalışmamaktadır.

#### Kullanıcı Aktivasyonu

Yeni kayıt olan kullanıcıların hesabını aktifleştirmek için MongoDB arayüzünden (MongoDB Compass, MongoDB Shell veya Atlas UI) manuel olarak müdahale etmeniz gerekmektedir.

**Aktivasyon Adımları:**

1. MongoDB bağlantınızı açın (MongoDB Compass, MongoDB Shell veya Atlas UI)
2. `dropspot` veritabanına gidin
3. `users` koleksiyonunu açın
4. Aktifleştirmek istediğiniz kullanıcıyı bulun (email ile arayın)
5. Kullanıcı dokümanını düzenleyin:
   - `status` alanını `"active"` olarak güncelleyin
   - `role` alanını `"A"` (admin) veya `"B"` (basic) olarak ayarlayın
   - Gerekirse `eulaAcceptedOn` ve `eulaAcceptedVersion` alanlarını güncelleyin

**Örnek MongoDB Update Komutu:**

```javascript
// MongoDB Shell veya Compass'te çalıştırın
db.users.updateOne(
  { email: "kullanici@example.com" },
  { 
    $set: { 
      status: "active",
      role: "B"  // "A" admin, "B" basic
    } 
  }
);
```

**Not:** Gelecek sürümlerde kullanıcı aktivasyonu otomatik olarak e-posta doğrulama veya admin paneli üzerinden yapılabilecektir. Şu an için bu işlem manuel olarak MongoDB üzerinden gerçekleştirilmelidir.

#### Bilinen Sınırlamalar

- Kullanıcı aktivasyonu manuel olarak MongoDB üzerinden yapılmalıdır
- Admin kullanıcı oluşturma işlemi henüz API üzerinden desteklenmemektedir
- Bazı yetkilendirme kontrolleri tam olarak uygulanmamış olabilir
- E-posta doğrulama sistemi henüz tam entegre değildir

Bu sınırlamalar gelecek güncellemelerde giderilecektir.

---

## 6. CI/CD Pipeline

Proje, GitHub Actions kullanarak otomatik CI/CD pipeline'ına sahiptir. Pipeline, kod kalitesi kontrolü ve build doğrulaması yapar.

### 6.1 Pipeline Yapısı

Pipeline şu adımları içerir:

1. **Code Checkout**: Repository kodunu alır
2. **Node.js Setup**: Node.js 22.9.0 kurulumu (npm cache ile hızlandırılmış)
3. **Dependencies Installation**: `npm ci` ile bağımlılıkları yükler
4. **ESLint**: Kod kalitesi kontrolü (hata olsa da devam eder)
5. **Build**: Production build (`npm run build:prod`)
6. **Verify**: Build çıktısını kontrol eder (`dist/start.js` dosyasının varlığını doğrular)

### 6.2 Tetikleyiciler

Pipeline şu durumlarda otomatik olarak çalışır:

- `main`, `develop`, `master` branch'lerine push yapıldığında
- Bu branch'lere pull request açıldığında

### 6.3 Pipeline Dosyası

Pipeline yapılandırması `.github/workflows/ci.yml` dosyasında bulunmaktadır.

**Örnek Pipeline Yapılandırması:**

```yaml
name: CI/CD Pipeline

on:
  push:
    branches: [ main, develop, master ]
  pull_request:
    branches: [ main, develop, master ]

jobs:
  build:
    name: Build and Lint
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '22.9.0'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run ESLint
        run: npm run eslint
        continue-on-error: true
      
      - name: Build project
        run: npm run build:prod
      
      - name: Verify build output
        run: |
          if [ ! -f "dist/start.js" ]; then
            echo "Build failed: dist/start.js not found"
            exit 1
          fi
          echo "Build successful"
```

### 6.4 Pipeline Durumu

Pipeline durumunu GitHub repository'nin **Actions** sekmesinden görüntüleyebilirsiniz. Her commit ve pull request için pipeline çalışır ve sonuçlar görüntülenir.

### 6.5 Notlar

- Pipeline şu an için sadece build ve lint kontrolü yapar
- Integration testler backend server gerektirdiği için CI'da çalıştırılmamaktadır
- Testler için local ortamda `npm run test:drop:with-server` komutu kullanılabilir

---

## 7. Ekran Görüntüleri

### 7.1 Kullanıcı Giriş Sayfası

Kullanıcılar e-posta ve şifre ile giriş yapabilir. JWT token ile kimlik doğrulama yapılır. "Forgot Password?" linki ile şifre sıfırlama özelliği mevcuttur.

![Kullanıcı Giriş Sayfası](./docs/images/signin.png)

### 7.2 Kullanıcı Drop Listesi Sayfası

Aktif drop'lar listelenir. Her drop için ID, isim, başlangıç/bitiş zamanları ve durum bilgileri gösterilir. Kullanıcılar "JOIN WAITLIST & CLAIM" butonu ile drop'lara katılabilir.

![Kullanıcı Drop Listesi](./docs/images/basic_view_drops.png)

### 7.3 Drop Detay ve Claim Sayfası

Drop detayları gösterilir ve kullanıcı claim işlemi yapabilir. Claim başarılı olduğunda yeşil bir banner ile "Claim successful! Your claim code is: XXXXXX" mesajı gösterilir. "VIEW MY CLAIM" butonu ile kullanıcı claim bilgilerini görüntüleyebilir.

![Drop Detay ve Claim Sayfası](./docs/images/basic_view_drop.png)

### 7.4 Claim Code Giriş Modalı

Kullanıcılar claim code'u manuel olarak girebilmek için modal dialog kullanabilir. "XXXXXXX" {7}(AZ-09) formatında claim code girişi yapılır ve "CLAIM" butonu ile onaylanır.

![Claim Code Giriş Modalı](./docs/images/basic_view_claim_code.png)

### 7.5 Admin Drop Yönetim Sayfası

Admin kullanıcılar drop'ları yönetebilir. Drop listesi görüntülenir, her drop için düzenleme ve silme butonları mevcuttur. "CREATE NEW DROP" butonu ile yeni drop oluşturulabilir.

![Admin Drop Yönetim Sayfası](./docs/images/admin_manage_drops.png)

---

## 8. Teknik Tercihler ve Kişisel Katkılar

### 8.1 Teknik Tercihler

- **TypeScript**: Tip güvenliği ve daha iyi IDE desteği için
- **Layered Architecture**: Kod organizasyonu ve test edilebilirlik için
- **RBAC (Role-Based Access Control)**: Esnek yetkilendirme için role-acl kütüphanesi kullanıldı
- **JSON Schema Validation**: Request validation için AJV kullanıldı
- **MongoDB Aggregation Pipeline**: Performans ve veri dönüşümü için
- **Distributed Locking**: Race condition önleme için

### 8.2 Kişisel Katkılar ve İnovasyonlar

#### 8.2.1 Priority Score Sistemi

Kullanıcıların drop'lara katılımında adil bir dağıtım için öncelik skoru hesaplama sistemi geliştirildi.

**Formül:** `priorityScore = base + (signup_latency_ms % A) + (account_age_days % B) - (rapid_actions % C)`

- **base**: 100 (temel skor)
- **signup_latency_ms**: Kullanıcı kayıt zamanı ile drop başlangıç zamanı arasındaki fark (milisaniye)
- **account_age_days**: Hesap yaşı (gün cinsinden)
- **rapid_actions**: Son 60 saniyedeki hızlı aksiyon sayısı (spam önleme)
- **A, B, C**: Seed'den dinamik olarak üretilen katsayılar

#### 8.2.2 Rapid Action Tracking

Spam önleme için kullanıcıların hızlı aksiyonlarını (join/leave/claim) takip eden sistem. Ayrı `rapid_actions` koleksiyonu kullanılır. TTL index ile 1 saat sonra otomatik silinir. Son 60 saniyedeki tüm drop aksiyonları sayılır ve priority score hesaplamasında kullanılır.

#### 8.2.3 Dynamic Authorization Filters

Kullanıcı rolüne göre dinamik filtreleme ve yetkilendirme sistemi. Static (role-based) ve dynamic (filters, asserts) authorization desteği ile attribute-based access control sağlanır. Kullanıcının yetkisine göre görüntülenecek alanlar (projected fields) belirlenir.

#### 8.2.4 Aggregation Pipeline Optimizasyonu

ObjectID → String dönüşümü ve default değer atama için MongoDB aggregation pipeline kullanımı. Manuel mapping yerine pipeline ile performans iyileştirmesi ve tutarlı veri dönüşümü sağlandı.

#### 8.2.5 Seed-Based Coefficient Generation

Seed değerinden dinamik katsayı üretimi. Her proje için farklı seed kullanılarak deterministik ama projeye özel katsayılar üretilir.

**Formül:** 
- A = 7 + (int(seed[0:2], 16) % 5) → 7-11 arası
- B = 13 + (int(seed[2:4], 16) % 7) → 13-19 arası  
- C = 3 + (int(seed[4:6], 16) % 3) → 3-5 arası

---

## 9. Seed Üretim Yöntemi ve Kullanımı

### 9.1 Seed Üretim Yöntemi

Seed, projenin benzersiz bir tanımlayıcısı olarak kullanılır ve dinamik katsayı üretimi için kullanılır.

**Seed Yapısı:**
- `projectStarted`: Proje başlangıç zamanı (YYYYMMDDHHmm formatında)
- `gitURL`: Git repository URL'i
- `firstCommitTimestamp`: İlk commit epoch timestamp
- `combinedFields`: `<gitURL>|<timestamp>|<startTime>` formatında birleştirilmiş alanlar
- `sha256FirstTwelve`: Combined fields'in SHA256 hash'inin ilk 12 karakteri
- `seed`: Final seed değeri (SHA256'ın ilk 12 karakteri)

**Üretim Adımları:**

1. Proje başlangıç zamanını belirleyin (YYYYMMDDHHmm formatında)
2. Git repository URL'ini alın
3. İlk commit timestamp'ini alın (`git log --reverse --format=%ct | head -n1`)
4. Combined fields oluşturun: `<gitURL>|<timestamp>|<startTime>`
5. SHA256 hash hesaplayın ve ilk 12 karakterini alın
6. Bu değeri seed olarak kullanın

### 9.2 Seed Kullanımı

Seed, `src/assets/config.json` dosyasında `Seed.seed` alanında saklanır. Priority score katsayıları (A, B, C) bu seed'den dinamik olarak üretilir.

**Katsayı Üretimi:** Seed'in hex karakterleri parse edilerek A, B, C katsayıları üretilir. Aynı seed her zaman aynı katsayıları üretir, bu sayede tutarlı davranış sağlanır.

---

## 📝 Lisans

MIT License

## 👤 Yazar

**Muhammed Yasin Türkeri**
- Email: muhammedyasinturkeri@gmail.com
- GitHub: [@mytrkr0](https://github.com/mytrkr0)
