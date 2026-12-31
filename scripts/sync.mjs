/**
 * Builds each kit from core/ plus the layers listed in KITS, in that order.
 *
 *   node scripts/sync.mjs           write every kit in kits/
 *   node scripts/sync.mjs --check   fail if kits/ is out of date, or core/ or
 *                                   addons/ mentions a hosting platform
 *
 * A layer may add files, replace earlier files, drop earlier files (listed in
 * remove.json), patch package.json (package.patch.json) and append to any
 * earlier file (<file>.append).
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  statSync,
  chmodSync,
} from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const KITS = [
  { name: 'standard', layers: ['versions/standard'] },
  { name: 'databricks', layers: ['versions/databricks'] },
  { name: 'chat-app', layers: ['versions/standard', 'addons/chat'] },
  { name: 'dashboard-app', layers: ['versions/standard', 'addons/dashboard'] },
  { name: 'dashboard-app-databricks', layers: ['versions/databricks', 'addons/dashboard'] },
  {
    name: 'chat-app-databricks',
    layers: ['versions/databricks', 'addons/chat', 'versions/databricks-chat'],
  },
  {
    name: 'chat-app-databricks-express',
    layers: [
      'versions/databricks',
      'addons/chat',
      'versions/databricks-chat',
      'versions/databricks-chat-express',
    ],
  },
];
const SKIP = new Set([
  'node_modules',
  'dist',
  'deploy',
  'coverage',
  'test-results',
  'playwright-report',
]);
const LOCAL = /^\.env($|\.local$)/;
const check = process.argv.includes('--check');

function read(dir, prefix = '') {
  const files = new Map();
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || LOCAL.test(entry.name)) continue;
    const name = prefix + entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) for (const [k, v] of read(full, `${name}/`)) files.set(k, v);
    else files.set(name, { data: readFileSync(full), mode: statSync(full).mode & 0o777 });
  }
  return files;
}

const core = read(path.join(ROOT, 'core'));
const problems = [];

// Everything but versions/ has to work on any host.
for (const [folder, files] of [
  ['core', core],
  ['addons', read(path.join(ROOT, 'addons'))],
]) {
  for (const [name, { data }] of files) {
    if (/databricks/i.test(data.toString())) problems.push(`${folder}/${name} mentions Databricks`);
  }
}

function patchPackage(base, patch) {
  const merged = { ...base, ...patch };
  for (const key of ['scripts', 'dependencies', 'devDependencies']) {
    const entries = Object.entries({ ...base[key], ...patch[key] });
    // Scripts keep their order; pnpm sorts dependencies.
    if (key !== 'scripts') entries.sort(([a], [b]) => (a < b ? -1 : 1));
    merged[key] = Object.fromEntries(entries);
  }
  return merged;
}

function addLayer(files, layer) {
  for (const [name, file] of read(path.join(ROOT, layer))) {
    if (name === 'package.patch.json') {
      const base = files.get('package.json');
      const merged = patchPackage(JSON.parse(base.data), JSON.parse(file.data));
      files.set('package.json', {
        ...base,
        data: Buffer.from(`${JSON.stringify(merged, null, 2)}\n`),
      });
    } else if (name === 'remove.json') {
      for (const target of JSON.parse(file.data)) {
        if (!files.delete(target)) problems.push(`${layer}/remove.json: there is no ${target}`);
      }
    } else if (name.endsWith('.append')) {
      const target = name.slice(0, -'.append'.length);
      const base = files.get(target);
      files.set(target, { ...base, data: Buffer.concat([base.data, file.data]) });
    } else files.set(name, file);
  }
}

for (const { name: version, layers } of KITS) {
  const files = new Map(core);
  for (const layer of layers) addLayer(files, layer);

  const kit = path.join(ROOT, 'kits', version);
  const current = read(kit);
  for (const [name, { data, mode }] of files) {
    if (current.get(name)?.data.equals(data)) continue;
    if (check) problems.push(`kits/${version}/${name} is out of date`);
    else {
      mkdirSync(path.dirname(path.join(kit, name)), { recursive: true });
      writeFileSync(path.join(kit, name), data);
      chmodSync(path.join(kit, name), mode);
    }
  }
  for (const name of current.keys()) {
    if (files.has(name)) continue;
    if (check) problems.push(`kits/${version}/${name} is not in core/ or ${layers.join(' or ')}`);
    else rmSync(path.join(kit, name));
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error('\nEdit core/, versions/ or addons/, then run: node scripts/sync.mjs');
  process.exit(1);
}
console.log(check ? 'Kits are up to date.' : 'Kits written.');
