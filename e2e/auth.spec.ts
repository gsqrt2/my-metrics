import { expect, test } from '@playwright/test'

import {
  clearMailbox,
  deleteAccounts,
  inviteFromDashboard,
  latestEmailText,
  restoreSeedPassword,
  SEED_PASSWORD,
  users,
} from './support/local-supabase'
import { logIn } from './support/login'

// These tests start logged out.
test.use({ storageState: { cookies: [], origins: [] } })

test('logged-out visitors are sent to the login page', async ({ page }) => {
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await expect(page.getByText(/sign up/i)).toHaveCount(0)
})

test('a wrong password is rejected', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(users.alex.email)
  await page.getByLabel('Password').fill('not-the-password')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByText('Wrong email or password.')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('logging in returns to the requested page, logging out ends the session', async ({
  page,
  isMobile,
}) => {
  const user = isMobile ? users.max : users.pat
  await page.goto('/profile')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(SEED_PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()

  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible()

  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('button', { name: new RegExp(user.displayName) }).click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/logbooks')
  await expect(page).toHaveURL(/\/login$/)
})

test('a forgotten password can be reset through the emailed link', async ({
  page,
  isMobile,
}) => {
  // Kim's password changes here, so run this once rather than per device.
  test.skip(isMobile, 'runs on desktop only')

  const newPassword = `reset-${Date.now()}`
  await clearMailbox(users.kim.email)

  await page.goto('/login')
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(
    page.getByRole('heading', { name: 'Reset your password' }),
  ).toBeVisible()
  await page.getByLabel('Email').fill(users.kim.email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(
    page.getByText(`If an account exists for ${users.kim.email}`),
  ).toBeVisible()

  const email = await latestEmailText(users.kim.email)
  const link = email.match(/https?:\/\/\S+\/reset-password\?\S+/)?.[0]
  expect(link, 'reset link in the email').toBeTruthy()

  try {
    await page.goto(link!)
    await expect(
      page.getByRole('heading', { name: 'Choose a new password' }),
    ).toBeVisible()
    await page.getByLabel('New password', { exact: true }).fill(newPassword)
    await page.getByLabel('Repeat new password').fill(newPassword)
    await page.getByRole('button', { name: 'Save new password' }).click()
    await expect(
      page.getByRole('heading', { name: 'Password changed' }),
    ).toBeVisible()

    await page.getByRole('link', { name: 'Continue to your logbooks' }).click()
    await expect(page.getByRole('heading', { name: 'Logbooks' })).toBeVisible()

    // The link works only once.
    await page.evaluate(() => localStorage.clear())
    await page.goto(link!)
    await expect(
      page.getByRole('heading', { name: "This link doesn't work" }),
    ).toBeVisible()
  } finally {
    await restoreSeedPassword(users.kim.email, newPassword).catch(() => {})
  }
})

test('someone invited from the Supabase dashboard chooses a name and password', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'runs on desktop only')

  const email = `e2e-welcome-${Date.now()}@example.com`
  const password = `welcome-${Date.now()}`
  try {
    await inviteFromDashboard(email)
    const text = await latestEmailText(email)
    const link = text.match(/https?:\/\/\S+\/welcome\?\S+/)?.[0]
    expect(link, 'welcome link in the email').toBeTruthy()

    await page.goto(link!)
    await expect(
      page.getByRole('heading', { name: 'Welcome to my-metrics' }),
    ).toBeVisible()
    await expect(page.getByText(email)).toBeVisible()

    await page.getByRole('button', { name: 'Set up account' }).click()
    await expect(page.getByText('Enter a display name.')).toBeVisible()

    await page.getByLabel('Your name').fill('Wendy Welcome')
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByLabel('Repeat password').fill(password)
    await page.getByRole('button', { name: 'Set up account' }).click()
    await expect(
      page.getByRole('heading', { name: "You're all set" }),
    ).toBeVisible()

    await page.getByRole('link', { name: 'Continue to your logbooks' }).click()
    await expect(page.getByRole('heading', { name: 'Logbooks' })).toBeVisible()
    await page.goto('/profile')
    await expect(page.getByLabel('Display name')).toHaveValue('Wendy Welcome')

    // The password works for logging in, and the link only once.
    await page.evaluate(() => localStorage.clear())
    await logIn(page, email, password)
    await page.evaluate(() => localStorage.clear())
    await page.goto(link!)
    await expect(
      page.getByRole('heading', { name: "This link doesn't work" }),
    ).toBeVisible()
  } finally {
    await deleteAccounts('e2e-welcome-%@example.com')
  }
})
