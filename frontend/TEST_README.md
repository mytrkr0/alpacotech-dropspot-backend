# Test Documentation

Bu proje hem component testleri hem de E2E (end-to-end) testleri içerir.

## Test Yapısı

### Component Testleri (Jest + React Testing Library)
- **Konum**: `test/components/`
- **Framework**: Jest + React Testing Library
- **Amaç**: UI componentlerinin doğru render edilmesini ve davranışlarını test eder

### E2E Testleri (Playwright)
- **Konum**: `test/e2e/`
- **Framework**: Playwright
- **Amaç**: Kullanıcı akışlarını ve sayfa navigasyonlarını test eder

## Testleri Çalıştırma

### Component Testleri

```bash
# Tüm component testlerini çalıştır
npm test

# Watch mode (değişiklikleri izleyerek testleri çalıştır)
npm run test:watch
```

### E2E Testleri

```bash
# Tüm E2E testlerini çalıştır
npm run test:e2e

# UI mode ile çalıştır (interaktif)
npm run test:e2e:ui
```

**Not**: E2E testleri çalıştırmadan önce development server'ın çalıştığından emin olun:
```bash
npm run dev
```

## Mevcut Testler

### Component Testleri

#### Button Component (`test/components/Button.test.tsx`)
- ✅ Button render testi
- ✅ Disabled button testi
- ✅ Variant testi
- ✅ Click event testi
- ✅ Disabled durumda click engelleme testi

#### Card Component (`test/components/Card.test.tsx`)
- ✅ Card title ve description render testi
- ✅ Card content render testi
- ✅ Card yapı testi

### E2E Testleri

#### Smoke Tests (`test/e2e/smoke.spec.ts`)
- ✅ Home page redirect testi
- ✅ Signup sayfası navigasyon testi
- ✅ Signin form validation testi
- ✅ Signup form validation testi

#### Authentication Flow (`test/e2e/auth-flow.spec.ts`)
- ✅ Signup flow testi
- ✅ Invalid signin error testi

## Test Kapsamı

### Component Testleri
- UI componentlerinin temel render davranışları
- User interaction testleri (click, disabled states)
- Component props testleri

### E2E Testleri
- Sayfa navigasyonları
- Form validasyonları
- Kullanıcı akışları (signup, signin)
- Error handling

## Yeni Test Ekleme

### Component Testi Ekleme

1. `test/components/` klasörüne yeni test dosyası ekleyin
2. Örnek format:
```typescript
import { render, screen } from '@testing-library/react';
import { YourComponent } from '@/components/your-component';

describe('YourComponent', () => {
  it('should render correctly', () => {
    render(<YourComponent />);
    expect(screen.getByText('Expected Text')).toBeInTheDocument();
  });
});
```

### E2E Testi Ekleme

1. `test/e2e/` klasörüne yeni test dosyası ekleyin (`.spec.ts` uzantılı)
2. Örnek format:
```typescript
import { test, expect } from '@playwright/test';

test.describe('Feature Name', () => {
  test('should do something', async ({ page }) => {
    await page.goto('/path');
    await expect(page.getByText('Expected')).toBeVisible();
  });
});
```

## Test Best Practices

1. **Test İsimlendirme**: Açıklayıcı test isimleri kullanın
2. **AAA Pattern**: Arrange, Act, Assert pattern'ini takip edin
3. **Isolation**: Her test bağımsız olmalı
4. **Cleanup**: Test sonrası temizlik yapın (E2E testlerde)
5. **Assertions**: Anlamlı assertion'lar kullanın

## Troubleshooting

### Jest Testleri Çalışmıyor
- `node_modules` klasörünü silip `npm install` çalıştırın
- Jest cache'ini temizleyin: `npm test -- --clearCache`

### Playwright Testleri Çalışmıyor
- Development server'ın çalıştığından emin olun
- Playwright browser'ları yükleyin: `npx playwright install`

