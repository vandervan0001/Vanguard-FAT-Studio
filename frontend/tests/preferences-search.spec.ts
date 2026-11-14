import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { Project, Snapshot } from '../src/types';

async function mutation(request: APIRequestContext, path: string) {
  const { token } = await (await request.get('/api/session')).json();
  expect((await request.post(`/api${path}`, { headers: { 'X-FAT-Token': token }, data: {} })).ok()).toBe(true);
}
async function snapshot(request: APIRequestContext): Promise<Snapshot> { return (await request.get('/api/state')).json(); }
async function mappingCsv(request: APIRequestContext) {
  const response = await request.get('/api/project');
  const project: Project = await response.json();
  const csv = await request.get('/api/mapping', { headers: {
    'X-FAT-Project-ID': project.id,
    'X-FAT-Project-Revision': response.headers()['x-fat-project-revision'],
    'X-FAT-Run-ID': (await snapshot(request)).run_id ?? '',
  } });
  expect(csv.ok()).toBe(true);
  return csv.text();
}
async function projectWithExtraTag(request: APIRequestContext) {
  const response = await request.get('/api/project');
  const project: Project = await response.json();
  project.tags.push({ ...project.tags.find(tag => tag.id === 'lt101_raw')!, id: 'draft_only', name: 'DraftOnly' });
  const { token } = await (await request.get('/api/session')).json();
  const saved = await request.put('/api/project', { headers: {
    'X-FAT-Token': token, 'X-FAT-Project-ID': project.id,
    'X-FAT-Project-Revision': response.headers()['x-fat-project-revision'],
    'X-FAT-Run-ID': (await snapshot(request)).run_id ?? '',
  }, data: project });
  expect(saved.ok()).toBe(true);
  return saved.json() as Promise<Project>;
}
async function boot(page: Page) {
  await page.goto('/');
  await expect(page.getByLabel('Nom du projet', { exact: true })).toBeVisible();
}
async function paused(page: Page) {
  await page.getByRole('button', { name: 'Démarrer', exact: true }).click();
  await expect(page.locator('.status-badge')).toHaveText('En cours');
  await page.getByRole('button', { name: 'Mettre en pause', exact: true }).click();
  await expect(page.locator('.status-badge')).toHaveText('En pause');
  await showInputs(page);
}
async function showInputs(page: Page) {
  // Pausing (and remounting P&ID while paused) opens its construction view.
  await page.getByRole('button', { name: 'Tester les I/O', exact: true }).click();
  await expect(page.locator('.workbench')).toHaveClass(/operating-mode/);
}
const trends = (page: Page) => page.getByRole('button', { name: 'Tendances & rapport', exact: true });
const variables = (page: Page) => page.getByRole('button', { name: /^Variables & mapping/ });

test.beforeEach(async ({ page, request }) => {
  if (['running', 'paused', 'error'].includes((await snapshot(request)).status)) await mutation(request, '/run/stop');
  await mutation(request, '/pilot/load');
  page.on('dialog', dialog => dialog.accept());
});

test('les courbes conservent le choix entre vues, purgent un tag retiré et repartent au chargement explicite', async ({ page, request }) => {
  const project = await projectWithExtraTag(request);
  const removed = project.tags.find(tag => tag.id === 'draft_only')!;
  const kept = project.tags.find(tag => tag.id === 'p101_request')!;
  const csv = await mappingCsv(request);
  await boot(page);
  await trends(page).click();
  const picker = page.locator('.trend-tag-picker');
  const selectedCount = await picker.locator('input:checked').count();
  for (let index = 0; index < selectedCount; index++) await picker.locator('input:checked').first().uncheck();
  await page.getByRole('button', { name: 'P&ID', exact: true }).click();
  await trends(page).click();
  await expect(picker.locator('input:checked')).toHaveCount(0);
  await picker.getByRole('checkbox', { name: removed.name, exact: false }).check();
  await picker.getByRole('checkbox', { name: kept.name, exact: true }).check();
  await variables(page).click();
  await page.getByLabel('Rechercher une variable', { exact: true }).fill(removed.id);
  await page.locator('.tag-name').click();
  await page.locator('.tag-details').getByRole('button', { name: 'Supprimer', exact: true }).click();
  await trends(page).click();
  await expect(picker.getByRole('checkbox', { name: removed.name, exact: false })).toHaveCount(0);
  await expect(picker.getByRole('checkbox', { name: kept.name, exact: true })).toBeChecked();
  await variables(page).click();
  await page.locator('input[type="file"][accept=".csv,text/csv"]').setInputFiles({ name: 'mapping.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByRole('status')).toContainText('Mapping importé et enregistré');
  await trends(page).click();
  await expect(picker.getByRole('checkbox', { name: removed.name, exact: false })).not.toBeChecked();
  await expect(picker.getByRole('checkbox', { name: kept.name, exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  await page.locator('.project-list').getByRole('button').filter({ hasText: project.name }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await trends(page).click();
  await expect(picker.getByRole('checkbox', { name: kept.name, exact: true })).not.toBeChecked();
  await expect(picker.locator('input:checked')).toHaveCount(Math.min(5, project.tags.filter(tag => tag.data_type !== 'BOOL').length));
});

test('le stimulus conserve texte, unité et diagnostic entre filtres et vues, sans écriture et malgré une indisponibilité', async ({ page, request }) => {
  const project: Project = await (await request.get('/api/project')).json();
  const tag = project.tags.find(tag => tag.id === 'lt101_raw')!;
  await boot(page);
  await paused(page);
  const forces: string[] = [];
  page.on('request', event => { if (new URL(event.url()).pathname.startsWith('/api/force')) forces.push(event.method()); });
  const field = page.getByLabel(`Forçage ${tag.name}`, { exact: true });
  const unit = page.getByLabel(`Unité de stimulus ${tag.name}`, { exact: true });
  const diagnostic = page.getByLabel(`Diagnostic hors plage ${tag.name}`, { exact: true });
  await unit.selectOption('mA');
  await field.fill('25.125');
  await diagnostic.check();
  const filter = page.getByLabel('Filtrer les entrées analogiques', { exact: true });
  await filter.fill('aucune-correspondance');
  await expect(field).toHaveCount(0);
  await filter.fill('');
  await expect(field).toHaveValue('25.125');
  await expect(unit).toHaveValue('mA');
  await expect(diagnostic).toBeChecked();
  await variables(page).click();
  await page.getByLabel('Rechercher une variable', { exact: true }).fill(tag.id);
  await page.locator('.tag-name').click();
  await expect(field).toHaveValue('25.125');
  await field.fill('');
  await trends(page).click();
  await page.getByRole('button', { name: 'P&ID', exact: true }).click();
  await showInputs(page);
  await expect(field).toHaveValue('');
  await field.fill('19.75');
  await page.route('**/api/state', route => route.abort('connectionfailed'));
  await expect(page.locator('.status-badge')).toHaveText('Service indisponible');
  await expect(field).toHaveValue('19.75');
  await expect(field).toBeDisabled();
  await page.unroute('**/api/state');
  await expect(field).toBeEnabled();
  const valid = await snapshot(request);
  await page.route('**/api/state', route => route.fulfill({ json: { ...valid, wall_time: new Date().toISOString(), project_revision: 'external-change' } }));
  await expect(page.getByRole('button', { name: 'Recharger le projet actif', exact: true })).toBeVisible();
  await expect(field).toHaveValue('19.75');
  await expect(unit).toHaveValue('mA');
  await expect(diagnostic).toBeChecked();
  await page.unroute('**/api/state');
  await expect(field).toBeEnabled();
  expect(forces).toEqual([]);
  expect((await snapshot(request)).tags[tag.id].forced).toBe(false);
});

test('un nouvel essai invalide un stimulus masqué et une conversion ou un type modifié ne le réutilise pas', async ({ page, request }) => {
  const project: Project = await (await request.get('/api/project')).json();
  const tag = project.tags.find(tag => tag.id === 'lt101_raw')!;
  await boot(page);
  await paused(page);
  const field = page.getByLabel(`Forçage ${tag.name}`, { exact: true });
  const unit = page.getByLabel(`Unité de stimulus ${tag.name}`, { exact: true });
  const diagnostic = page.getByLabel(`Diagnostic hors plage ${tag.name}`, { exact: true });
  await unit.selectOption('mA');
  await field.fill('24');
  await diagnostic.check();
  const previous = (await snapshot(request)).run_id;
  await page.getByLabel('Filtrer les entrées analogiques', { exact: true }).fill('aucune-correspondance');
  await page.getByRole('button', { name: 'Arrêter l’essai', exact: true }).click();
  await paused(page);
  expect((await snapshot(request)).run_id).not.toBe(previous);
  await page.getByLabel('Filtrer les entrées analogiques', { exact: true }).fill('');
  await expect(page.locator(`[data-tag="${tag.id}"] .stimulus-draft-notice`)).toBeVisible();
  await expect(unit).toHaveValue('engineering');
  await expect(diagnostic).not.toBeChecked();
  await field.fill('77.25');
  await variables(page).click();
  await page.getByLabel('Rechercher une variable', { exact: true }).fill(tag.id);
  await page.locator('.tag-name').click();
  await page.getByRole('combobox', { name: `Conversion analogique ${tag.name}`, exact: true }).selectOption('linear');
  await expect(field).not.toHaveValue('77.25');
  await expect(page.locator('.tag-details .stimulus-draft-notice')).toBeVisible();
  await field.fill('66.25');
  await page.locator('.tag-details').getByRole('combobox', { name: 'Type', exact: true }).selectOption('REAL');
  await expect(field).not.toHaveValue('66.25');
  await expect(page.locator('.tag-details .stimulus-draft-notice')).toBeVisible();
  expect((await snapshot(request)).tags[tag.id].forced).toBe(false);
});

test('supprimer puis réimporter le même identifiant ne ressuscite pas son stimulus', async ({ page, request }) => {
  const project = await projectWithExtraTag(request);
  const tag = project.tags.find(tag => tag.id === 'draft_only')!;
  const csv = await mappingCsv(request);
  await boot(page);
  await paused(page);
  const field = page.getByLabel(`Forçage ${tag.name}`, { exact: true });
  await field.fill('73.125');
  await page.getByLabel(`Diagnostic hors plage ${tag.name}`, { exact: true }).check();
  await variables(page).click();
  await page.getByLabel('Rechercher une variable', { exact: true }).fill(tag.id);
  await page.locator('.tag-name').click();
  await page.locator('.tag-details').getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page.locator('.tag-name')).toHaveCount(0);
  await page.locator('input[type="file"][accept=".csv,text/csv"]').setInputFiles({ name: 'mapping.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByRole('status')).toContainText('Mapping importé et enregistré');
  await page.getByRole('button', { name: 'P&ID', exact: true }).click();
  await paused(page);
  await expect(field).not.toHaveValue('73.125');
  await expect(page.getByLabel(`Diagnostic hors plage ${tag.name}`, { exact: true })).not.toBeChecked();
});

for (const language of ['FR', 'EN'] as const) test(`recherches locales clavier à 390 px en ${language}, sélection et brouillons conservés`, async ({ page, request }, testInfo) => {
  await mutation(request, '/demo/load');
  const project: Project = await (await request.get('/api/project')).json();
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  if (language === 'EN') await page.getByRole('button', { name: 'EN', exact: true }).click();
  const english = language === 'EN';
  const labels = english ? { project: 'Project name', scenarios: 'Scenarios', search: 'Search scenarios', steps: 'Scenario JSON steps', clear: 'Clear search', open: 'Open', searchProject: 'Search workspaces or projects' } : { project: 'Nom du projet', scenarios: 'Scénarios', search: 'Rechercher un scénario', steps: 'Étapes JSON du scénario', clear: 'Effacer la recherche', open: 'Ouvrir', searchProject: 'Rechercher un dossier ou un projet' };
  const mutations: string[] = [];
  page.on('request', event => { if (new URL(event.url()).pathname.startsWith('/api/') && !['GET', 'HEAD'].includes(event.method())) mutations.push(event.url()); });
  await page.getByLabel(labels.project, { exact: true }).fill('Brouillon conservé');
  await page.getByRole('button', { name: labels.scenarios, exact: true }).click();
  const scenario = project.scenarios[0];
  const search = page.getByLabel(labels.search, { exact: true });
  await search.fill(scenario.id);
  await page.locator('.scenario-list-item').filter({ hasText: scenario.name }).press('Enter');
  const draft = '[{"at_s": 1, "message": "Brouillon incomplet"}';
  await page.getByLabel(labels.steps, { exact: true }).fill(draft);
  await search.fill('sans-correspondance');
  await expect(page.locator('.scenario-list-item')).toHaveCount(1); // Free run is always reachable.
  await expect(page.locator('.scenario-list')).toContainText(english ? 'The selected scenario remains open in the editor.' : 'Le scénario sélectionné reste ouvert dans l’éditeur.');
  await expect(page.getByLabel(labels.steps, { exact: true })).toHaveValue(draft);
  await page.locator('.scenario-list').getByRole('button', { name: labels.clear, exact: true }).press('Enter');
  await expect(page.locator('.scenario-list-item[aria-pressed="true"]')).toContainText(scenario.name);
  await expect(page.getByLabel(labels.steps, { exact: true })).toHaveValue(draft);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath(`scenario-search-${language}-390.png`), fullPage: true });
  await page.route('**/api/workspaces', route => route.fulfill({ json: [
    { id: 'workspace-alpha', name: 'Étude Alpha', path: 'C:/fixtures/archives/alpha', active: true, project_id: project.id },
    { id: 'workspace-beta', name: 'Dossier Beta', path: 'C:/fixtures/beta', active: false, project_id: null },
  ] }));
  await page.getByRole('button', { name: labels.open, exact: true }).click();
  const dialog = page.getByRole('dialog');
  const projectSearch = dialog.getByLabel(labels.searchProject, { exact: true });
  await projectSearch.fill(project.id);
  await expect(dialog.locator('.project-list > button')).toHaveCount(1);
  await projectSearch.fill('etude ALPHA');
  await expect(dialog.locator('.workspace-item')).toHaveCount(1);
  await expect(dialog.locator('.workspace-item')).toContainText('Étude Alpha');
  await projectSearch.fill('workspace-beta');
  await expect(dialog.locator('.workspace-item')).toHaveCount(1);
  await expect(dialog.locator('.workspace-item')).toContainText('Dossier Beta');
  await projectSearch.fill('fixtures/archives');
  await expect(dialog.locator('.workspace-item')).toHaveCount(1);
  await projectSearch.fill('sans-correspondance');
  await expect(dialog.locator('.project-list > button')).toHaveCount(0);
  await expect(dialog.locator('.workspace-item')).toHaveCount(0);
  await expect(dialog.locator('.local-search-summary')).toContainText('0 /');
  await projectSearch.press('Tab');
  await expect(dialog.getByRole('button', { name: labels.clear, exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(projectSearch).toHaveValue('');
  await expect(dialog.locator('.project-list > button')).not.toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath(`project-search-${language}-390.png`), fullPage: true });
  const bounds = (await dialog.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  await projectSearch.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: labels.open, exact: true })).toBeFocused();
  await expect(page.getByLabel(labels.project, { exact: true })).toHaveValue('Brouillon conservé');
  await expect(page.getByLabel(labels.steps, { exact: true })).toHaveValue(draft);
  expect(mutations).toEqual([]);
  expect(await (await request.get('/api/project')).json()).toEqual(project);
});
