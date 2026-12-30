/**
 * Builds each kit from core/ plus versions/<name>/.
 *
 *   node scripts/sync.mjs           write kits/standard and kits/databricks
 *   node scripts/sync.mjs --check   fail if kits/ is out of date, or core/
 *                                   mentions a hosting platform
 *
 * A version may add files, replace core files, patch package.json
 * (package.patch.json) and append to any file (<file>.append).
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

for (const [name, { data }] of core) {
  if (/databricks/i.test(data.toString())) problems.push(`core/${name} mentions Databricks`);
}

for (const version of readdirSync(path.join(ROOT, 'versions'))) {
  const files = new Map(core);
  for (const [name, file] of read(path.join(ROOT, 'versions', version))) {
    if (name === 'package.patch.json') {
      const base = JSON.parse(core.get('package.json').data);
      const patch = JSON.parse(file.data);
      const merged = { ...base, ...patch, scripts: { ...base.scripts, ...patch.scripts } };
      files.set('package.json', {
        ...core.get('package.json'),
        data: Buffer.from(`${JSON.stringify(merged, null, 2)}\n`),
      });
    } else if (name.endsWith('.append')) {
      const target = name.slice(0, -'.append'.length);
      const base = core.get(target);
      files.set(target, { ...base, data: Buffer.concat([base.data, file.data]) });
    } else files.set(name, file);
  }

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
    if (check) problems.push(`kits/${version}/${name} is not in core/ or versions/${version}/`);
    else rmSync(path.join(kit, name));
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error('\nEdit core/ or versions/, then run: node scripts/sync.mjs');
  process.exit(1);
}
console.log(check ? 'Kits are up to date.' : 'Kits written.');
