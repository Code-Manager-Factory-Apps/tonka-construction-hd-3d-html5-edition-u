import { readdir, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const dist = resolve(process.argv[2] ?? 'dist');
const maxFilesExclusive = 75;
const maxBytesExclusive = 15_000_000;
const files = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath);
    else if (entry.isFile()) files.push({ path: relative(dist, fullPath), bytes: (await stat(fullPath)).size });
  }
}

try {
  await walk(dist);
} catch (error) {
  console.error(`DIST AUDIT FAIL: cannot read ${dist}: ${error.message}`);
  process.exitCode = 1;
}

if (process.exitCode !== 1) {
  const bytes = files.reduce((total, file) => total + file.bytes, 0);
  const countOk = files.length < maxFilesExclusive;
  const bytesOk = bytes < maxBytesExclusive;
  console.log(`dist: ${dist}`);
  console.log(`files: ${files.length} (required < ${maxFilesExclusive}) ${countOk ? 'PASS' : 'FAIL'}`);
  console.log(`bytes: ${bytes} (required < ${maxBytesExclusive}) ${bytesOk ? 'PASS' : 'FAIL'}`);
  if (!countOk || !bytesOk) {
    console.error('Largest files:');
    for (const file of [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 8)) console.error(`  ${file.bytes}\t${file.path}`);
    process.exitCode = 1;
  } else console.log('DIST AUDIT PASS');
}
