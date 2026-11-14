import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { RunSummary, Snapshot } from '../src/types';

async function mutation(request: APIRequestContext, path: string) {
  const { token } = await (await request.get('/api/session')).json();
  const response = await request.post(`/api${path}`, { headers: { 'X-FAT-Token': token }, data: {} });
  expect(response.ok()).toBe(true);
  return response.json();
}

test.beforeEach(async ({ request }) => {
  const state: Snapshot = await (await request.get('/api/state')).json();
  if (['running', 'paused', 'error'].includes(state.status)) await mutation(request, '/run/stop');
  await mutation(request, '/demo/load');
});

// Synthetic rows exercise UI pagination/filter races. Python tests separately
// visit 507 real stored runs; the export case below retains real JSON evidence.
const historyRows: RunSummary[] = [
  { id: 'fixture-completed', project_id: 'pump-fixture', project_name: 'Pompe Étalonnée', scenario_id: 'pressure-check', scenario_name: 'Épreuve pression', started_at: '2026-11-14T10:00:00+00:00', status: 'completed', verdict: 'not_evaluated' },
  { id: 'fixture-error', project_id: 'pump-fixture', project_name: 'Pompe Étalonnée', started_at: '2026-11-13T10:00:00+00:00', status: 'error', verdict: 'fail' },
];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function responsePage(route: Route, items: RunSummary[], options: { total?: number; offset?: number; workspace?: string } = {}) {
  const headers = route.request().headers();
  const offset = options.offset ?? 0;
  const total = options.total ?? items.length;
  return { items, total, page_cursor: `fixture-${offset}`, next_cursor: offset + items.length < total ? `fixture-${offset + items.length}` : null,
    workspace_id: options.workspace ?? headers['x-fat-workspace-id'], project_id: headers['x-fat-project-id'],
    project_revision: headers['x-fat-project-revision'], run_id: headers['x-fat-run-id'] || null, metadata_live: true };
}

async function mockHistory(page: Page, rows: () => RunSummary[]) {
  const queries: URLSearchParams[] = [];
  await page.route('**/api/runs/page?*', route => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    expect(route.request().headers()['x-fat-workspace-id']).toBeTruthy();
    expect(route.request().headers()['x-fat-project-revision']).toBeTruthy();
    const terms = normalize(query.get('q') ?? '').trim().split(/\s+/).filter(Boolean);
    const filtered = rows().filter(row => (!query.has('status') || row.status === query.get('status'))
      && (!query.has('verdict') || row.verdict === query.get('verdict'))
      && terms.every(term => normalize(`${row.id} ${row.project_name} ${row.project_id} ${row.scenario_name ?? ''} ${row.scenario_id ?? ''} ${row.started_at}`).includes(term)));
    const offset = Number((query.get('cursor') ?? 'fixture-0').replace('fixture-', ''));
    const limit = Number(query.get('limit'));
    return route.fulfill({ json: responsePage(route, filtered.slice(offset, offset + limit), { total: filtered.length, offset }) });
  });
  return queries;
}

async function openHistory(page: Page, language = 'FR') {
  await page.goto('/');
  await page.getByRole('button', { name: language, exact: true }).click();
  await page.getByRole('button', { name: language === 'FR' ? 'Tendances & rapport' : 'Trends & report', exact: true }).click();
  await page.getByRole('button', { name: language === 'FR' ? 'Historique' : 'History', exact: true }).click();
  return page.getByRole('dialog');
}

test('historique paginé, recherche scénario et export du bon essai', async ({ page, request }) => {
  const started: Snapshot = await mutation(request, '/run/start');
  await mutation(request, '/run/stop');
  const stored: RunSummary[] = await (await request.get('/api/runs')).json();
  const real = stored.find(run => run.id === started.run_id)!;
  expect(real).toBeDefined();
  const fillers = Array.from({ length: 50 }, (_, index) => ({ ...historyRows[0], id: `fixture-page-${index}`, project_name: `Pagination ${index}` }));
  const queries = await mockHistory(page, () => [...fillers, real, ...historyRows]);
  await page.goto('/');
  await page.getByRole('button', { name: 'Tendances & rapport', exact: true }).click();
  await page.getByLabel('Observations', { exact: true }).fill('Brouillon conservé pendant la consultation');
  const mutations: string[] = [];
  const exports: string[] = [];
  page.on('request', event => {
    if (!['GET', 'HEAD'].includes(event.method())) mutations.push(event.url());
    if (new URL(event.url()).pathname.endsWith('/json')) {
      exports.push(new URL(event.url()).pathname);
      expect(event.headers()['x-fat-workspace-id']).toBeTruthy();
    }
  });
  await page.getByRole('button', { name: 'Historique', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Essais enregistrés' });
  await expect(dialog.getByRole('status')).toHaveText('50 / 53 essais affichés');
  await dialog.getByRole('button', { name: 'Page suivante', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('3 / 53 essais affichés');
  await expect(dialog.locator('.saved-run').first()).toHaveAttribute('data-run-id', real.id!);
  const downloaded = page.waitForEvent('download');
  await dialog.locator('.saved-run').first().getByRole('button', { name: 'JSON', exact: true }).click();
  const evidence = JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'));
  expect(evidence.id).toBe(started.run_id);
  expect(evidence.result.verdict).toBe('not_evaluated');
  expect(exports).toEqual([`/api/runs/${started.run_id}/json`]);
  await dialog.getByRole('button', { name: 'Page précédente', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('50 / 53 essais affichés');
  expect(queries.at(-1)!.get('cursor')).toBe('fixture-0');
  await dialog.getByLabel('Rechercher un essai', { exact: true }).fill('  etalonnee  pression  2026-11-14  ');
  await expect(dialog.locator('.saved-run')).toHaveCount(1);
  await expect(dialog.locator('.history-scenario')).toContainText('Épreuve pression');
  await expect(dialog.locator('.history-outcomes')).toContainText('Terminé');
  await expect(dialog.locator('.history-outcomes')).toContainText('Non évalué');
  expect(queries.at(-1)!.has('cursor')).toBe(false);
  await dialog.getByRole('combobox', { name: 'Verdict humain', exact: true }).selectOption('pass');
  await expect(dialog.getByText('Aucun essai ne correspond aux filtres.', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('status')).toHaveText('0 / 0 essais affichés');
  await dialog.getByRole('button', { name: 'Effacer les filtres', exact: true }).click();
  await dialog.getByRole('combobox', { name: 'Statut technique', exact: true }).selectOption('error');
  await dialog.getByRole('combobox', { name: 'Verdict humain', exact: true }).selectOption('fail');
  await expect(dialog.locator('.saved-run')).toHaveAttribute('data-run-id', 'fixture-error');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Historique', exact: true })).toBeFocused();
  await expect(page.getByLabel('Observations', { exact: true })).toHaveValue('Brouillon conservé pendant la consultation');
  expect(mutations).toEqual([]);
});

test('historique anglais conserve les noms et distingue une liste vide', async ({ page }) => {
  let rows = historyRows;
  await mockHistory(page, () => rows);
  const dialog = await openHistory(page, 'EN');
  await expect(dialog.locator('.history-scenario').filter({ hasText: 'Manual run' })).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Technical status', exact: true }).selectOption('completed');
  await expect(dialog.getByRole('status')).toHaveText('1 / 1 runs shown');
  await expect(dialog.locator('.saved-run strong')).toHaveText('Pompe Étalonnée');
  await expect(dialog.locator('.history-outcomes')).toContainText('Completed');
  await expect(dialog.locator('.history-outcomes')).toContainText('Not evaluated');
  await expect(dialog.locator('.history-limit')).toContainText('UTC');
  await expect(dialog.locator('.history-scenario')).toContainText('Épreuve pression');
  await page.keyboard.press('Escape');
  rows = [];
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('0 / 0 runs shown');
  await expect(dialog.getByText('No recorded runs.', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Clear filters', exact: true })).toBeDisabled();
});

test('une réponse ancienne ne remplace pas un filtre récent', async ({ page }) => {
  let delayed: Route | undefined;
  await page.route('**/api/runs/page?*', route => {
    const query = new URL(route.request().url()).searchParams.get('q');
    if (query === 'lent') { delayed = route; return; }
    return route.fulfill({ json: responsePage(route, query === 'récent' ? [historyRows[1]] : historyRows) });
  });
  const dialog = await openHistory(page);
  await expect(dialog.locator('.saved-run')).toHaveCount(2);
  await dialog.getByLabel('Rechercher un essai', { exact: true }).fill('lent');
  await expect.poll(() => Boolean(delayed)).toBe(true);
  await dialog.getByLabel('Rechercher un essai', { exact: true }).fill('récent');
  await expect(dialog.locator('.saved-run')).toHaveAttribute('data-run-id', 'fixture-error');
  await delayed!.fulfill({ json: responsePage(delayed!, [historyRows[0]]) }).catch(() => undefined);
  await expect(dialog.locator('.saved-run')).toHaveAttribute('data-run-id', 'fixture-error');
  await expect(dialog.getByLabel('Rechercher un essai', { exact: true })).toHaveValue('récent');
});

test('conflit de contexte visible sans relance ni export d’un autre dossier', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/runs/page?*', route => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 409, json: { detail: 'Le dossier actif a changé ; conserver le brouillon et recharger avant d’agir.' } });
    return route.fulfill({ json: responsePage(route, historyRows, { workspace: 'unexpected-workspace' }) });
  });
  const dialog = await openHistory(page);
  await expect(dialog.getByRole('alert')).toContainText('Le dossier actif a changé');
  await expect(dialog.locator('.saved-run')).toHaveCount(0);
  expect(requests).toBe(1);
  await dialog.getByRole('button', { name: 'Actualiser', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Le contexte de consultation a changé');
  await expect(dialog.locator('.saved-run')).toHaveCount(0);
  expect(requests).toBe(2);
});

for (const language of ['FR', 'EN']) {
  test(`commandes et historique accessibles à 390 px en ${language}`, async ({ page }, testInfo) => {
    await mockHistory(page, () => historyRows);
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto('/');
    await page.getByRole('button', { name: language, exact: true }).click();
    await expect(page.getByRole('button', { name: language === 'FR' ? 'Enregistrer' : 'Save', exact: true })).toBeInViewport();
    await expect(page.getByLabel(language === 'FR' ? 'Scénario' : 'Scenario', { exact: true })).toBeInViewport();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(391);
    await page.screenshot({ path: testInfo.outputPath(`workbench-${language}-390.png`) });
    await page.getByRole('button', { name: language === 'FR' ? 'Tendances & rapport' : 'Trends & report', exact: true }).click();
    await page.getByRole('button', { name: language === 'FR' ? 'Historique' : 'History', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel(language === 'FR' ? 'Rechercher un essai' : 'Search runs', { exact: true })).toBeInViewport();
    await expect(dialog.locator('.saved-run').first().getByRole('button', { name: 'JSON', exact: true })).toBeInViewport();
    expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    await dialog.screenshot({ path: testInfo.outputPath(`history-${language}-390.png`) });
  });
}
