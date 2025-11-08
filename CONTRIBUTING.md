# Alpacotech DropSpot Backend'e Katkıda Bulunma

Alpacotech DropSpot Backend projesine katkıda bulunmak istediğiniz için teşekkürler! Bu belge, nasıl katkıda bulunabileceğinizi anlamanıza yardımcı olacaktır.

## İçindekiler

- [Sorun Analizi](#sorun-analizi)
- [Güvenlik Sorunları Bildirme](#güvenlik-sorunları-bildirme)
- [Kod Katkısı](#kod-katkısı)
- [Kod Stili ve Standartlar](#kod-stili-ve-standartlar)
- [Test Yazma](#test-yazma)
- [Pull Request Süreci](#pull-request-süreci)

## Sorun Analizi

Sorun raporlarını analiz etmek çok fazla çaba gerektirebilir. Her türlü yardım memnuniyetle karşılanır!

[GitHub issue tracker](https://github.com/mytrkr0/alpacotech-dropspot-backend/issues) sayfasına gidin ve üzerinde çalışılması gereken veya düzeltilmesi gereken açık bir sorun bulun. Belki bir [kod katkısı](#kod-katkısı) ile bir hata düzeltmesi bile yapabilirsiniz?

## Sorun İşleme Süreci

Bir sorun bildirildiğinde, bir maintainer bunu inceleyecek ve ya gerçek bir sorun olarak onaylayacak (uygun bir etiket vererek), ya sorun değilse kapatacak, ya da daha fazla detay isteyecektir. Onaylanan sorunlar daha sonra ya bir maintainer'a atanır, ya da "contribution welcome" olarak açık bırakılır. Gerçek bir hata hakkındaki sorun, düzeltme commit edildiğinde kapatılır.

## Güvenlik Sorunları Bildirme

Bir güvenlik sorunu bulursanız, lütfen sorumlu bir şekilde davranın ve bunu halka açık issue tracker'da değil, doğrudan bize bildirin, böylece istismar edilmeden önce düzeltebiliriz:

- **E-posta**: muhammedyasinturkeri@gmail.com
- **Konu**: "Security Issue - Alpacotech DropSpot Backend"

Güvenlik sorunlarını bildirirken lütfen şunları ekleyin:
- Sorunun açıklaması
- Etkilenen bileşenler
- Potansiyel etki
- Önerilen çözüm (varsa)

## Kod Katkısı

Alpacotech DropSpot Backend'e hata düzeltmeleri veya yeni özellikler eklemek için kod katkısında bulunmaktan memnuniyet duyarız.

### Başlamadan Önce

1. Projeyi fork edin
2. Yerel bir kopya oluşturun (`git clone`)
3. Yeni bir branch oluşturun (`git checkout -b feature/amazing-feature`)
4. Değişikliklerinizi yapın
5. Değişikliklerinizi commit edin (`git commit -m 'Add some amazing feature'`)
6. Branch'inizi push edin (`git push origin feature/amazing-feature`)
7. Bir Pull Request açın

### Geliştirme Ortamı Kurulumu

1. Repository'yi klonlayın:
```bash
git clone https://github.com/mytrkr0/alpacotech-dropspot-backend.git
cd alpacotech-dropspot-backend
```

2. Bağımlılıkları yükleyin:
```bash
npm install
```

3. Konfigürasyon dosyasını ayarlayın:
- `src/assets/config.json` dosyasını düzenleyin
- MongoDB connection string'i ayarlayın
- Gerekli diğer ayarları yapın

4. Geliştirme sunucusunu başlatın:
```bash
npm run start:dev:nodemon
```

## Kod Stili ve Standartlar

### TypeScript Standartları

- TypeScript 4.8.4 kullanıyoruz
- Tüm dosyalar `.ts` uzantılı olmalıdır
- Tip tanımlamaları açık ve net olmalıdır
- `any` tipinden mümkün olduğunca kaçınılmalıdır

### Kod Organizasyonu

- **Router Katmanı**: `src/server/rest/v1/router/`
- **Service Katmanı**: `src/server/rest/v1/service/`
- **Storage Katmanı**: `src/storage/mongodb/`
- **Authorization**: `src/authorization/`
- **Types**: `src/types/`

### Naming Conventions

- **Dosyalar**: PascalCase (örn: `DropService.ts`)
- **Sınıflar**: PascalCase (örn: `DropService`)
- **Fonksiyonlar**: camelCase (örn: `handleCreateDrop`)
- **Değişkenler**: camelCase (örn: `dropData`)
- **Sabitler**: UPPER_SNAKE_CASE (örn: `MODULE_NAME`)

### Kod Formatı

- 2 veya 4 space indentation kullanın (proje genelinde tutarlı olun)
- Noktalı virgül kullanın
- Tek tırnak kullanın (string'ler için)
- Trailing comma kullanmayın

### Yorumlar

- Karmaşık iş mantığı için açıklayıcı yorumlar ekleyin
- JSDoc formatında fonksiyon dokümantasyonu ekleyin
- TODO yorumları için `// TODO: açıklama` formatını kullanın

## Test Yazma

### Test Standartları

- Tüm yeni özellikler için test yazılmalıdır
- Test dosyaları `test/` dizininde olmalıdır
- Test dosya isimleri `*.test.ts` veya `*Test.ts` formatında olmalıdır

### Test Çalıştırma

```bash
# Tüm testleri çalıştır
npm run test:jest

# Belirli bir test dosyasını çalıştır
npm run test:jest -- test/api/DropTest.ts

# Test ile birlikte sunucuyu başlat
npm run test:drop:with-server
```

### Test Yazma İlkeleri

- Her test bağımsız olmalıdır
- Test verileri test içinde oluşturulmalıdır
- Mock'lar gerektiğinde kullanılmalıdır
- Test isimleri açıklayıcı olmalıdır (örn: `should create a new drop`)

## Pull Request Süreci

### PR Açmadan Önce

1. Kodunuzun testlerini çalıştırdığınızdan emin olun
2. Linter hatalarını düzelttiğinizden emin olun
3. README.md'yi güncellediyseniz, değişiklikleri belirtin
4. Breaking changes varsa, bunları açıkça belirtin

### PR Açarken

1. **Başlık**: Değişikliği açıkça özetleyin (örn: "Add priority score calculation for drop claims")
2. **Açıklama**: 
   - Ne değişti?
   - Neden değişti?
   - Nasıl test edildi?
   - Breaking changes var mı?
3. **İlgili Issue**: Varsa, ilgili issue numarasını ekleyin (örn: "Fixes #123")

### PR İnceleme Süreci

- Tüm PR'lar en az bir maintainer tarafından incelenmelidir
- Code review feedback'i alırsanız, lütfen değişiklikleri yapın ve tekrar gözden geçirilmesi için bildirin
- PR'ınız onaylandıktan sonra merge edilecektir

## Lisans

Bu projeye katkıda bulunarak, katkılarınızın projenin [MIT License](LICENSE) altında lisanslanacağını kabul etmiş olursunuz.

## İletişim

Sorularınız veya önerileriniz için:

- **GitHub Issues**: [Issue Tracker](https://github.com/mytrkr0/alpacotech-dropspot-backend/issues)
- **E-posta**: muhammedyasinturkeri@gmail.com

Tekrar teşekkürler! 🎉
