import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { checkCatalogs, parseCatalog } from './check-i18n.mjs';

const checker = fileURLToPath(new URL('./check-i18n.mjs', import.meta.url));

test('validates every application catalogue without a browser or server', async () => {
  const result = await checkCatalogs(fileURLToPath(new URL('../src/locales', import.meta.url)));
  assert.ok(result.catalogs > 0 && result.unique > 0);
});

test('accepts escaped strings, literal user substitutions and repeated placeholders', () => {
  const entries = parseCatalog(JSON.stringify({
    'État {name}: {name} / {0}': 'State {name}: {name} / {0}',
    'Texte "cité" : \\': 'Quoted "text" : \\',
    ['__proto__']: 'Prototype',
  }), 'valid.json');
  assert.equal(entries.get('État {name}: {name} / {0}'), 'State {name}: {name} / {0}');
  assert.equal(entries.get('Texte "cité" : \\'), 'Quoted "text" : \\');
  assert.equal(entries.get('__proto__'), 'Prototype');
});

for (const [label, text, error] of [
  ['duplicate', '{"Bonjour":"Hello","Bonjour":"Hi"}', /duplicate key/],
  ['escaped duplicate', '{"Bonjour":"Hello","Bonj\\u006fur":"Hi"}', /duplicate key/],
  ['missing placeholder', '{"Valeur {value}":"Value"}', /placeholders differ/],
  ['extra placeholder', '{"Valeur":"Value {value}"}', /placeholders differ/],
  ['placeholder multiplicity', '{"{value} {value}":"{value}"}', /placeholders differ/],
  ['blank value', '{"Bonjour":"  "}', /empty/],
  ['blank key', '{"  ":"Hello"}', /empty/],
  ['non-string value', '{"Bonjour":42}', /must be a string/],
  ['nested value', '{"Bonjour":{"nested":"Hello"}}', /must be a string/],
  ['array root', '[]', /JSON object/],
  ['empty catalogue', '{}', /empty/],
  ['malformed JSON', '{"Bonjour":', /JSON/],
]) {
  test(`refuses ${label}`, () => assert.throws(() => parseCatalog(text, 'broken.json'), error));
}

test('CLI accepts identical shared keys and fails conflicting catalogues with their filenames', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'fat-i18n-'));
  try {
    await writeFile(join(directory, 'first.json'), '{"Écart":"Fail"}');
    await writeFile(join(directory, 'second.json'), '{"Écart":"Fail","État":"Status"}');
    assert.deepEqual(await checkCatalogs(directory), { catalogs: 2, entries: 3, unique: 2 });
    const valid = spawnSync(process.execPath, [checker, directory], { encoding: 'utf8' });
    assert.equal(valid.status, 0, valid.stderr);
    assert.deepEqual(JSON.parse(valid.stdout), { catalogs: 2, entries: 3, unique: 2 });
    await writeFile(join(directory, 'second.json'), '{"Écart":"Deviation"}');
    const invalid = spawnSync(process.execPath, [checker, directory], { encoding: 'utf8' });
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /second.json: conflicting translation with first.json/);
    assert.equal(invalid.stdout, '');
  } finally {
    await rm(directory, { recursive: true });
  }
});

test('CLI rejects an empty catalogue directory', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'fat-i18n-empty-'));
  try {
    const result = spawnSync(process.execPath, [checker, directory], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No translation catalogues/);
  } finally {
    await rm(directory, { recursive: true });
  }
});
