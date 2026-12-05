import { test, expect } from '@playwright/test';

type TestAccount = {
  key: string;
  email: string;
  password: string;
  destination: string;
};

function loadAccounts(): TestAccount[] {
  const raw = process.env.AUTH_TEST_ACCOUNTS_JSON;
  if (!raw) return [];
  try {
    const accounts = JSON.parse(raw) as unknown;
    if (!Array.isArray(accounts)) return [];
    return accounts.filter((account): account is TestAccount =>
      !!account
      && typeof account === 'object'
      && typeof (account as TestAccount).key === 'string'
      && typeof (account as TestAccount).email === 'string'
      && typeof (account as TestAccount).password === 'string'
      && typeof (account as TestAccount).destination === 'string',
    );
  } catch {
    return [];
  }
}

const accounts = loadAccounts();
const apiOrigin = process.env.NEXT_PUBLIC_API_URL || 'https://api.liorandb.com';

test.describe('production authentication account switching', () => {
  test.skip(accounts.length < 5, 'Set AUTH_TEST_ACCOUNTS_JSON with disposable A-E accounts to run this production regression suite.');
  test.describe.configure({ mode: 'serial' });

  test('switches repeatedly without retaining the previous identity', async ({ page }) => {
    const sequence = [...accounts, ...accounts.slice().reverse(), ...accounts];
    let previousEmail: string | undefined;

    for (const account of sequence) {
      await page.goto('/login', { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Email Address').fill(account.email);
      await page.getByLabel('Password').fill(account.password);
      await page.getByRole('button', { name: /sign in to dashboard/i }).click();

      await page.waitForURL((url) => url.pathname === account.destination, { timeout: 30_000 });
      expect(new URL(page.url()).pathname).toBe(account.destination);
      const me = await page.evaluate(async (origin) => {
        const response = await fetch(`${origin}/api/auth/me`, { credentials: 'include', cache: 'no-store' });
        return response.json();
      }, apiOrigin);
      expect(me.authenticated).toBe(true);
      expect(me.user?.email).toBe(account.email);
      if (previousEmail && previousEmail !== account.email) {
        await expect(page.locator('body')).not.toContainText(previousEmail);
      }

      if (account.destination !== '/verify-email') {
        await page.getByRole('button', { name: /sign out/i }).first().click();
        await page.waitForURL((url) => url.pathname === '/login', { timeout: 30_000 });
      }
      previousEmail = account.email;
    }
  });

  test('survives hard refresh and browser back after logout', async ({ page }) => {
    const account = accounts.find((candidate) => candidate.destination === '/dashboard') || accounts[0];
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.getByLabel('Password').fill(account.password);
    await page.getByRole('button', { name: /sign in to dashboard/i }).click();
    await page.waitForURL((url) => url.pathname === account.destination, { timeout: 30_000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(new URL(page.url()).pathname).toBe(account.destination);

    if (account.destination !== '/verify-email') {
      await page.getByRole('button', { name: /sign out/i }).first().click();
      await page.waitForURL((url) => url.pathname === '/login', { timeout: 30_000 });
      await page.goBack();
      await expect(page).toHaveURL(/\/login$/);
    }
  });
});
