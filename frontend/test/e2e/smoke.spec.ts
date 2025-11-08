import { test, expect } from '@playwright/test';

test.describe('Smoke Tests', () => {
  test('should load home page and redirect to signin', async ({ page }) => {
    await page.goto('/');
    
    // Should redirect to signin page
    await expect(page).toHaveURL(/.*signin/);
    
    // Should have sign in form
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });

  test('should navigate to signup page', async ({ page }) => {
    await page.goto('/signin');
    
    // Click sign up link
    await page.getByRole('link', { name: /sign up/i }).click();
    
    // Should be on signup page
    await expect(page).toHaveURL(/.*signup/);
    await expect(page.getByRole('heading', { name: /create account/i })).toBeVisible();
    
    // Should have signup form fields
    await expect(page.getByLabel(/name/i)).toBeVisible();
    await expect(page.getByLabel(/surname/i)).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/mobile/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByLabel(/captcha/i)).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /accept.*terms/i })).toBeVisible();
  });

  test('should show validation errors on signin form', async ({ page }) => {
    await page.goto('/signin');
    
    // Try to submit empty form
    await page.getByRole('button', { name: /sign in/i }).click();
    
    // Should show validation errors
    await expect(page.getByText(/invalid email/i).or(page.getByText(/email is required/i))).toBeVisible();
    await expect(page.getByText(/password.*required/i).or(page.getByText(/password.*8/i))).toBeVisible();
  });

  test('should show validation errors on signup form', async ({ page }) => {
    await page.goto('/signup');
    
    // Try to submit empty form
    await page.getByRole('button', { name: /sign up/i }).click();
    
    // Should show validation errors
    await expect(page.getByText(/name.*required/i)).toBeVisible();
    await expect(page.getByText(/surname.*required/i)).toBeVisible();
    await expect(page.getByText(/invalid email/i).or(page.getByText(/email.*required/i))).toBeVisible();
  });
});

