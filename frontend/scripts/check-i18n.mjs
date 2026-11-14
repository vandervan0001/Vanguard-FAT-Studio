import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Catalogues are deliberately flat JSON string maps. Tokenize after JSON.parse
// validates syntax so duplicate (including escaped) keys cannot disappear.
export function parseCatalog(text, filename) {
  const parsed = JSON.parse(text);
  if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') {
    throw new Error(`${filename}: expected a JSON object of translations.`);
  }
  const tokens = text.match(/"(?:\\.|[^"\\])*"|[^\s]/g);
  const entries = new Map();
  let index = 1;
  while (tokens[index] !== '}') {
    const source = JSON.parse(tokens[index++]);
    index++; // The colon was already validated by JSON.parse.
    const token = tokens[index++];
    if (!token.startsWith('"')) throw new Error(`${filename}: translation must be a string: ${JSON.stringify(source)}`);
    const target = JSON.parse(token);
    if (entries.has(source)) throw new Error(`${filename}: duplicate key: ${JSON.stringify(source)}`);
    if (!source.trim() || !target.trim()) throw new Error(`${filename}: empty source or translation: ${JSON.stringify(source)}`);
    const placeholders = value => [...value.matchAll(/\{([\w.]+)\}/g)].map(match => match[1]).sort();
    if (JSON.stringify(placeholders(source)) !== JSON.stringify(placeholders(target))) {
      throw new Error(`${filename}: placeholders differ: ${JSON.stringify(source)}`);
    }
    entries.set(source, target);
    if (tokens[index] === ',') index++;
  }
  if (!entries.size) throw new Error(`${filename}: catalogue is empty.`);
  return entries;
}

export async function checkCatalogs(directory) {
  const files = (await readdir(directory)).filter(name => name.endsWith('.json')).sort();
  if (!files.length) throw new Error(`No translation catalogues in ${directory}`);
  const combined = new Map();
  let entries = 0;
  for (const filename of files) {
    const catalog = parseCatalog(await readFile(resolve(directory, filename), 'utf8'), filename);
    for (const [source, target] of catalog) {
      const previous = combined.get(source);
      if (previous && previous.target !== target) {
        throw new Error(`${filename}: conflicting translation with ${previous.filename}: ${JSON.stringify(source)}`);
      }
      combined.set(source, { target, filename });
      entries++;
    }
  }
  return { catalogs: files.length, entries, unique: combined.size };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length > 3) throw new Error('Usage: node scripts/check-i18n.mjs [catalogue-directory]');
    const directory = process.argv[2] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../src/locales');
    console.log(JSON.stringify(await checkCatalogs(directory)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
