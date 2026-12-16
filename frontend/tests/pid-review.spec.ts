import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('ouvre la revue, lit un exemple et un fichier, sans écrire dans le projet', async ({ page }, info) => {
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Relire un P&ID', exact: true });
  await expect(opener).toBeVisible();
  const initial = await (await page.request.get('/api/project')).json();
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Relire un P&ID' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Voir un exemple' }).click();
  await expect(dialog.getByRole('status')).toContainText('Revue humaine à faire');
  await expect(dialog.getByRole('row', { name: /LT-101/ })).toBeVisible();
  await dialog.getByText('Sens de circulation déduits (1)').click();
  await expect(dialog.getByText(/L-01 · FLOWS_TO/)).toBeVisible();
  await dialog.getByLabel('Rechercher un repère').fill('LT-101');
  await expect(dialog.getByRole('row', { name: /P-101/ })).toHaveCount(0);
  const csvDownload = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Exporter les repères filtrés' }).click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toBe('reperes-pid.csv');
  const csvBody = await readFile((await csv.path())!, 'utf8');
  expect(csvBody).toContain('LT-101');
  expect(csvBody).not.toContain('P-101');
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Télécharger le rapport JSON' }).click();
  expect((await download).suggestedFilename()).toBe('revue-pid.fat.json');

  const file = dialog.getByLabel('Fichier JSON du P&ID');
  await file.setInputFiles({ name: 'invalide.json', mimeType: 'application/json', buffer: Buffer.from('{"x":0,"x":1}') });
  await expect(dialog.getByRole('alert')).toContainText('Clé JSON dupliquée');
  await expect(dialog.getByRole('button', { name: 'Télécharger le rapport JSON' })).toHaveCount(0);
  const equipment = initial.equipment[0];
  const model = { schema_version: '0.1', project: 'Atelier', title: 'Modèle de contrôle',
    sheets: [{ number: '01' }], equipment: [{ tag: equipment.name }], instruments: [], lines: [],
    holds: ['Réserve de démonstration'] };
  await file.setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
  await expect(dialog.getByRole('row').nth(1)).toContainText('Candidat à vérifier');
  await dialog.getByText('Réserves de conception (1)').click();
  await expect(dialog.getByText('Réserve de démonstration')).toBeVisible();
  await page.screenshot({ path: info.outputPath('revue-desktop.png') });
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(await (await page.request.get('/api/project')).json()).toEqual(initial);
});

test('la revue reste lisible et contrôlable sur un écran étroit', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Relire un P&ID', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Relire un P&ID' });
  await dialog.getByRole('button', { name: 'Voir un exemple' }).click();
  await expect(dialog.getByRole('status')).toContainText('3 repère');
  const bounds = await dialog.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: info.outputPath('revue-mobile.png') });
  await dialog.getByRole('button', { name: 'Fermer la revue P&ID' }).click();
  await expect(dialog).toHaveCount(0);
});
