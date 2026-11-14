import { expect, test, type APIRequestContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { getLocale, setLocale, t } from '../src/i18n';

async function mutation(request: APIRequestContext, path: string, data: unknown = {}) {
  const token = (await (await request.get('/api/session')).json()).token;
  const response = await request.post(`/api${path}`, { headers: { 'X-FAT-Token': token }, data });
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ request }) => {
  const state = await (await request.get('/api/state')).json();
  if (['running', 'paused', 'error'].includes(state.status)) await mutation(request, '/run/stop');
  await mutation(request, '/demo/load');
});

test('switching FR/EN preserves a project draft and sends no mutation', async ({ page, request }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const original = await (await request.get('/api/project')).json();
  await page.getByLabel('Nom du projet', { exact: true }).fill('Essai français <raw>');
  const mutations: string[] = [];
  page.on('request', event => { if (!['GET', 'HEAD'].includes(event.method())) mutations.push(event.url()); });
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByLabel('Project name', { exact: true })).toHaveValue('Essai français <raw>');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Tags & mapping/ })).toBeVisible();
  await expect(page.locator('.status-badge')).toHaveText('Ready');
  expect(await (await request.get('/api/project')).json()).toEqual(original);
  await page.screenshot({ path: testInfo.outputPath('english-workbench.png') });
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await expect(page.getByLabel('Nom du projet', { exact: true })).toHaveValue('Essai français <raw>');
  expect(mutations).toEqual([]);
  expect(errors).toEqual([]);
});

test('scenario JSON draft survives language changes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Scénarios', exact: true }).click();
  await page.locator('.scenario-list-item').nth(1).click();
  const draft = '[{"at_s": 1, "message": "Brouillon à conserver"}';
  await page.getByLabel('Étapes JSON du scénario', { exact: true }).fill(draft);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByLabel('Scenario JSON steps', { exact: true })).toHaveValue(draft);
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await expect(page.getByLabel('Étapes JSON du scénario', { exact: true })).toHaveValue(draft);
});

test('English preference persists and report download uses English without translating evidence', async ({ page, request }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.reload();
  await expect(page.getByLabel('Project name', { exact: true })).toHaveValue('TK-101 · Banc de remplissage');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.status-badge')).toHaveText('Running');
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await expect(page.locator('.status-badge')).toHaveText('En cours');
  const before = await (await request.get('/api/state')).json();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  expect((await (await request.get('/api/state')).json()).run_id).toBe(before.run_id);
  await page.getByRole('button', { name: 'Stop the run', exact: true }).click();
  await page.getByRole('button', { name: 'Trends & report', exact: true }).click();
  await page.getByLabel('Observations', { exact: true }).fill('Réserve saisie par le testeur <raw>');
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await expect(page.getByLabel('Observations', { exact: true })).toHaveValue('Réserve saisie par le testeur <raw>');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: 'Save the conclusion', exact: true }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'FAT report', exact: true }).click();
  const report = await readFile((await (await downloaded).path())!, 'utf8');
  expect(report).toContain('<html lang="en">');
  expect(report).toContain('NOT EVALUATED');
  expect(report).toContain('Réserve saisie par le testeur &lt;raw&gt;');
});

test('locale preference follows another tab without losing the open sheet draft', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Échanges P&ID', exact: true }).click();
  await page.getByRole('button', { name: 'Mise en page', exact: true }).click();
  await page.getByLabel('Titre du dessin', { exact: true }).fill('Dessin français conservé');
  const second = await context.newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByLabel('Drawing title', { exact: true })).toHaveValue('Dessin français conservé');
  const preview = page.waitForRequest(event => new URL(event.url()).pathname === '/api/pid/preview');
  await page.getByRole('button', { name: 'Generate preview', exact: true }).click();
  expect(new URL((await preview).url()).searchParams.get('language')).toBe('en');
  await expect(page.getByRole('img', { name: 'Preview of the P&ID sheet with its title block', exact: true })).toBeVisible();
  await second.close();
});

test('translation fallback and substitutions retain literal diagnostic values', () => {
  const previous = getLocale();
  try {
    setLocale('en');
    expect(t('constructor')).toBe('constructor');
    expect(t('toString')).toBe('toString');
    expect(t('Texte utilisateur inconnu')).toBe('Texte utilisateur inconnu');
    expect(t('Erreur HTTP {status}.', { status: '$&<raw>' })).toBe('HTTP error $&<raw>.');
    setLocale('fr');
    expect(t('Erreur HTTP {status}.', { status: 409 })).toBe('Erreur HTTP 409.');
  } finally { setLocale(previous); }
});

test.describe('browser language', () => {
  test.use({ locale: 'en-GB' });
  test('uses English on the first visit when requested by the browser', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Project name', { exact: true })).toHaveValue('TK-101 · Banc de remplissage');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
