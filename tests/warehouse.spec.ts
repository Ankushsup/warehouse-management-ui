import { randomBytes, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Browser, Page } from '@playwright/test';
import type { Dashboard, Floor, Pallet, Role, Session } from '../src/api';

const apiUrl = (process.env.API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

function credentials(role: Role) {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const username = process.env[`${prefix}_USERNAME`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!username || !password) throw new Error(`Set ${prefix}_USERNAME and ${prefix}_PASSWORD before running Playwright.`);
  return { username, password };
}

async function signIn(page: Page, role: Role) {
  const { username, password } = credentials(role);
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Username' }).fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible();
}

async function apiSignIn(request: APIRequestContext, role: Role) {
  const response = await request.post(`${apiUrl}/api/auth/login/`, { data: credentials(role) });
  expect(response.status()).toBe(200);
  const { access }: Session = await response.json();
  return { Authorization: `Bearer ${access}` };
}

async function separateSession(browser: Browser, role: Role, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  try {
    await signIn(page, role);
    return { context, page };
  } catch (error) {
    await context.close();
    throw error;
  }
}

test('technician loads and unloads while an auditor sees both changes within five seconds', async ({ page, browser, baseURL, request }) => {
  await signIn(page, 'technician');
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'A1 Transfer point' })).toBeVisible();
  const auditor = await separateSession(browser, 'auditor', baseURL);
  const number = `PW-${randomUUID()}`;
  const headers = await apiSignIn(request, 'technician');
  try {
    const freeTile = page.getByRole('button', { name: /^[A-E][1-5] Free$/ }).first();
    const code = (await freeTile.getAttribute('aria-label'))!.split(' ')[0];
    await expect(auditor.page.getByRole('button', { name: `${code} Free` })).toBeVisible();
    await expect(auditor.page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0);
    await freeTile.click();
    await page.getByRole('button', { name: 'Load here' }).click();
    const load = page.getByRole('dialog', { name: 'Load pallet' });
    await expect(load.getByLabel('Destination')).toHaveValue(code);
    await load.getByLabel('Pallet number').fill(number);
    await load.getByLabel('Barcode').fill(`BC-${number}`);
    await load.getByLabel('Product name').fill('Integration filter kit');
    await load.getByLabel('Quantity').fill('14');
    const loading = page.waitForResponse(response => response.url().endsWith('/warehouse/load/') && response.request().method() === 'POST');
    await load.getByRole('button', { name: 'Confirm load' }).click();
    expect((await loading).status()).toBe(201);
    await expect(auditor.page.getByRole('button', { name: `${code} Occupied` })).toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('alert')).toContainText(`loaded into ${code}`);
    await auditor.page.getByRole('button', { name: `${code} Occupied` }).click();
    await expect(auditor.page.getByRole('region', { name: 'Location details' })).toContainText(number);
    await expect(auditor.page.getByRole('button', { name: 'Unload pallet' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Unload pallet' }).click();
    const unloading = page.waitForResponse(response => response.url().endsWith(`/${code}/unload/`) && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Confirm unload' }).click();
    expect((await unloading).status()).toBe(204);
    await expect(auditor.page.getByRole('button', { name: `${code} Free` })).toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('alert')).toContainText(`unloaded from ${code}`);
  } finally {
    await auditor.context.close();
    const { locations }: Floor = await (await request.get(`${apiUrl}/api/warehouse/map/`, { headers })).json();
    const leftover = locations.find(location => location.pallet?.number === number)?.pallet;
    if (leftover) await request.post(`${apiUrl}/api/warehouse/${leftover.location}/unload/`, { headers, data: { pallet_id: leftover.id } });
  }
});

test('auditor sees seven days of capacity and shuttle data on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, 'auditor');
  await expect(page.getByRole('region', { name: 'Storage floor' }).getByRole('button')).toHaveCount(25);
  const sizes = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.width);
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Occupancy dashboard' })).toBeVisible();
  await page.getByText('View history as a table').click();
  const history = page.getByRole('table', { name: 'Seven-day occupancy values' });
  await expect(history.getByRole('row')).toHaveCount(8);
  const values = await history.locator('tbody tr').allTextContents();
  expect(values).toHaveLength(7);
  await expect(page.getByRole('table', { name: 'Current pallets' })).toBeVisible();
  await page.getByRole('link', { name: 'Shuttle' }).click();
  await expect(page.getByRole('heading', { name: 'Shuttle status' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'SH-01' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Shuttle battery' })).toHaveAttribute('aria-valuenow', '86');
});

test('admin creates, changes role, resets password and removes account access', async ({ page, request }) => {
  const username = `pw_${randomUUID()}`;
  const password = randomBytes(32).toString('base64url');
  const replacement = randomBytes(32).toString('base64url');
  await signIn(page, 'admin');
  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByRole('button', { name: 'Create user' }).click();
  const create = page.getByRole('dialog', { name: 'Create user' });
  await create.getByLabel('Username').fill(username);
  await create.getByLabel('Role').selectOption('auditor');
  await create.getByLabel('Password').fill(password);
  await create.getByRole('button', { name: 'Create user' }).click();

  const headers = await apiSignIn(request, 'admin');
  try {
    await expect(page.getByRole('alert')).toContainText(`${username} created`);
    const original = await request.post(`${apiUrl}/api/auth/login/`, { data: { username, password } });
    expect(original.status()).toBe(200);
    const originalSession: Session = await original.json();
    expect(originalSession.user.role).toBe('auditor');
    await page.getByRole('button', { name: `Edit ${username}` }).click();
    const edit = page.getByRole('dialog');
    await edit.getByLabel('Role').selectOption('technician');
    await edit.getByLabel('New password').fill(replacement);
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alert')).toContainText(`${username} updated`);
    expect((await request.post(`${apiUrl}/api/auth/login/`, { data: { username, password } })).status()).toBe(401);
    expect((await request.get(`${apiUrl}/api/auth/me/`, { headers: { Authorization: `Bearer ${originalSession.access}` } })).status()).toBe(401);
    const login = await request.post(`${apiUrl}/api/auth/login/`, { data: { username, password: replacement } });
    expect(login.status()).toBe(200);
    const session: Session = await login.json();
    expect(session.user.role).toBe('technician');
    await page.getByRole('button', { name: `Edit ${username}` }).click();
    await edit.getByRole('switch', { name: 'Account access enabled' }).uncheck();
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: username })).toContainText('Disabled');
    expect((await request.get(`${apiUrl}/api/auth/me/`, { headers: { Authorization: `Bearer ${session.access}` } })).status()).toBe(401);
    expect((await request.post(`${apiUrl}/api/auth/login/`, { data: { username, password: replacement } })).status()).toBe(401);
  } finally {
    const accounts = await (await request.get(`${apiUrl}/api/users/`, { headers })).json() as Session['user'][];
    const leftover = accounts.find(account => account.username === username && account.is_active);
    if (leftover) await request.patch(`${apiUrl}/api/users/${leftover.id}/`, { headers, data: { is_active: false } });
  }
});

test('API rejects forbidden writes, stale unloads and competing stock mutations', async ({ request }) => {
  const technician = await apiSignIn(request, 'technician');
  const auditor = await apiSignIn(request, 'auditor');
  const admin = await apiSignIn(request, 'admin');
  const dashboard = await request.get(`${apiUrl}/api/dashboard/`, { headers: admin });
  expect(dashboard.status()).toBe(200);
  const history: Dashboard = await dashboard.json();
  expect(history.history).toHaveLength(7);
  expect(history.history.every(day => day.free + day.occupied === history.capacity)).toBe(true);
  expect(history.history.at(-1)?.occupied).toBe(history.occupied);
  for (const path of ['/api/dashboard/', '/api/users/']) {
    expect((await request.get(`${apiUrl}${path}`, { headers: technician })).status()).toBe(403);
  }
  expect((await request.get(`${apiUrl}/api/users/`, { headers: auditor })).status()).toBe(403);
  expect((await request.get(`${apiUrl}/api/warehouse/map/`)).status()).toBe(401);

  const headers = technician;
  const { locations }: Floor = await (await request.get(`${apiUrl}/api/warehouse/map/`, { headers })).json();
  const free = locations.filter(location => location.state === 'free');
  expect(free.length).toBeGreaterThanOrEqual(2);
  const location = free[0].code;
  const alternate = free[1].code;
  const suffix = randomUUID();
  const data = { number: `RACE-${suffix}`, barcode: `BC-${suffix}`, product_name: 'Synthetic fasteners', quantity: 3, location };
  const load = (input: typeof data) => request.post(`${apiUrl}/api/warehouse/load/`, { headers, data: input });
  const unload = (id: number) => request.post(`${apiUrl}/api/warehouse/${location}/unload/`, { headers, data: { pallet_id: id } });
  expect((await request.post(`${apiUrl}/api/warehouse/load/`, { headers: auditor, data })).status()).toBe(403);
  expect((await request.post(`${apiUrl}/api/warehouse/${location}/unload/`, { headers: auditor, data: { pallet_id: 1 } })).status()).toBe(403);
  for (const quantity of [0, -1, 1.5, 2147483648]) expect((await load({ ...data, quantity })).status()).toBe(400);
  expect((await load({ ...data, location: 'A1' })).status()).toBe(400);
  expect((await request.post(`${apiUrl}/api/warehouse/A1/unload/`, { headers, data: { pallet_id: 1 } })).status()).toBe(409);
  expect((await unload(1)).status()).toBe(409);
  const contender = { ...data, number: `OTHER-${suffix}`, barcode: `OTHER-BC-${suffix}` };
  const stock = new Set<number>();
  try {
    const race = await Promise.all([load(data), load(contender)]);
    for (const response of race) {
      if (response.status() === 201) stock.add((await response.json() as Pallet).id);
    }
    expect(race.map(response => response.status()).sort()).toEqual([201, 409]);
    const original = await race.find(response => response.status() === 201)!.json() as Pallet;
    expect((await load({ ...data, location: alternate, number: original.number })).status()).toBe(409);
    expect((await load({ ...data, location: alternate, number: `DUP-${suffix}`, barcode: original.barcode })).status()).toBe(409);
    const unloadRace = await Promise.all([unload(original.id), unload(original.id)]);
    expect(unloadRace.map(response => response.status()).sort()).toEqual([204, 409]);
    const replacement = await load(contender);
    expect(replacement.status()).toBe(201);
    stock.add((await replacement.json() as Pallet).id);
    expect((await unload(original.id)).status()).toBe(409);
    const floor: Floor = await (await request.get(`${apiUrl}/api/warehouse/map/`, { headers })).json();
    expect(floor.locations.find(tile => tile.code === location)?.pallet?.number).toBe(contender.number);
  } finally {
    for (const id of stock) await unload(id);
  }
});
