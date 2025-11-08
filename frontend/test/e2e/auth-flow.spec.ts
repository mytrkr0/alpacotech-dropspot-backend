import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Clear any existing auth tokens
    await page.goto('/signin');
    await page.evaluate(() => {
      localStorage.clear();
    });
  });

  test('should complete signup flow', async ({ page }) => {
    await page.goto('/signup');
    
    // Fill signup form
    await page.getByLabel(/name/i).fill('Test');
    await page.getByLabel(/surname/i).fill('User');
    await page.getByLabel(/email/i).fill(`test${Date.now()}@example.com`);
    await page.getByLabel(/mobile/i).fill('+905551234567');
    await page.getByLabel(/password/i).fill('Test123!@#');
    await page.getByLabel(/captcha/i).fill('testing');
    await page.getByRole('checkbox', { name: /accept.*terms/i }).check();
    
    // Submit form
    await page.getByRole('button', { name: /sign up/i }).click();
    
    // Should redirect to signin page after successful signup
    await expect(page).toHaveURL(/.*signin/);
  });

  test('should show error on invalid signin', async ({ page }) => {
    await page.goto('/signin');
    
    // Fill with invalid credentials
    await page.getByLabel(/email/i).fill('invalid@example.com');
    await page.getByLabel(/password/i).fill('wrongpassword');
    await page.getByRole('checkbox', { name: /accept.*terms/i }).check();
    
    // Submit form
    await page.getByRole('button', { name: /sign in/i }).click();
    
    // Should show error toast (wait for it to appear)
    await page.waitForTimeout(1000);
    // Error message should be visible (either in toast or form)
    const errorVisible = await page.getByText(/failed|error|invalid/i).isVisible().catch(() => false);
    expect(errorVisible).toBeTruthy();
  });
});

