import { test, expect } from '@playwright/test';

function mangleAuthCookie(cookies : any, modifier : any) {
  return cookies.map((c : any) => {
    if (c.name.includes('-auth-token')) {
      try {
        let str = decodeURIComponent(c.value);
        let isBase64 = false;
        if (str.startsWith('base64-')) {
          isBase64 = true;
          str = Buffer.from(str.slice(7), 'base64').toString('utf-8');
        }
        const val = JSON.parse(str);
        
        modifier(val);
        
        str = JSON.stringify(val);
        if (isBase64) {
          str = 'base64-' + Buffer.from(str).toString('base64');
        }
        c.value = encodeURIComponent(str);
      } catch (e) {
        console.error("Cookie parse error:", e);
      }
    }
    return c;
  });
}

test.describe('Authentication & RBAC Flows', () => {

  test('Admin login successfully redirects to /admin/inventory', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/.*\/admin\/inventory/);
    await expect(page.locator('h1').filter({ hasText: 'Inventory Overview' })).toBeVisible();
  });

  test('Picker login successfully redirects to /picker', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'picker@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/.*\/picker/);
    await expect(page.locator('h1').filter({ hasText: 'DarkStore Picker' })).toBeVisible();
  });

  test('Missing Profile Data redirects to setup_pending', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'newuser@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/.*\/login\?reason=setup_pending/);
  });

  test('Direct URL Manipulation: Picker attempting to access /admin/inventory redirects back to /picker', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'picker@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/picker/);

    // Navigate to admin manually
    await page.goto('/admin/inventory');
    
    // Should be bounced back to picker
    await expect(page).toHaveURL(/.*\/picker/);
  });

  test('The Stale Cache Bug: Back button after login', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin\/inventory/);

    // Go back to login
    // In Playwright we can just navigate to /login to simulate going back to it.
    await page.goto('/login');
    // Because we are authenticated, proxy should redirect us back to admin/inventory
    await expect(page).toHaveURL(/.*\/admin\/inventory/);
  });

  test('Expired Access Token (Valid Refresh) rotates token without redirect loops', async ({ page, context }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin\/inventory/);

    // Force expired token by modifying cookie
    const cookies = await context.cookies();
    const newCookies = mangleAuthCookie(cookies, (val : any) => {
      val.access_token = 'expired-admin';
      val.expires_at = Math.floor(Date.now() / 1000) - 3600;
    });
    
    await context.clearCookies();
    await context.addCookies(newCookies);

    // Navigate to protected page, should trigger refresh in middleware and NOT redirect to login
    await page.goto('/admin/inventory');
    await expect(page).toHaveURL(/.*\/admin\/inventory/);
    
    // Verify the new token is in cookies (was rotated)
    const finalCookies = await context.cookies();
    const authCookie = finalCookies.find(c => c.name.includes('-auth-token'));
    
    let str = decodeURIComponent(authCookie!.value);
    if (str.startsWith('base64-')) str = Buffer.from(str.slice(7), 'base64').toString('utf-8');
    const val = JSON.parse(str);
    
    expect(val.access_token).toContain('mock-new-access-token');
  });

  test('Invalid Refresh Token: graceful redirect to login with reason=expired', async ({ page, context }) => {
    // Login
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin\/inventory/);

    // Mangle refresh token
    const cookies = await context.cookies();
    const newCookies = mangleAuthCookie(cookies,(val : any) => {
      val.access_token = 'expired-admin';
      val.refresh_token = 'invalid-refresh-token';
    });
    
    await context.clearCookies();
    await context.addCookies(newCookies);

    await page.goto('/admin/inventory');
    await expect(page).toHaveURL(/.*\/login\?redirect=%2Fadmin%2Finventory&reason=expired/);
  });

  test('Concurrent Requests: token rotation race condition', async ({ page, context }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/admin\/inventory/);

    const cookies = await context.cookies();
    const newCookies = mangleAuthCookie(cookies, (val : any) => {
      val.access_token = 'expired-admin';
      val.expires_at = Math.floor(Date.now() / 1000) - 3600;
    });
    
    await context.clearCookies();
    await context.addCookies(newCookies);

    // Fire 3 simultaneous requests to different protected routes
    const [res1, res2, res3] = await Promise.all([
      page.request.get('/admin/inventory'),
      page.request.get('/admin/movements'),
      page.request.get('/admin/products'),
    ]);

    // All should be successful (200), none should redirect to login
    expect(res1.ok()).toBeTruthy();
    expect(res2.ok()).toBeTruthy();
    expect(res3.ok()).toBeTruthy();
    
    expect(res1.url()).toContain('/admin/inventory');
    expect(res2.url()).toContain('/admin/movements');
    expect(res3.url()).toContain('/admin/products');
  });
});
