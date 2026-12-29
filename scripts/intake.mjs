#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lane root is two levels above app/scripts/
const laneRoot = path.resolve(__dirname, '../..');
const appRoot = path.resolve(__dirname, '..');
const assetsDir = path.join(laneRoot, 'assets');
const publicMediaDir = path.join(appRoot, 'public', 'media');

function resolveZipPath() {
  const candidates = [
    process.env.TONKA_PACK_ZIP,
    path.resolve(laneRoot, '../../inputs/tonka_html_3d_pack_zh1xsauxlg.zip'),
    path.resolve(laneRoot, 'inputs/tonka_html_3d_pack_zh1xsauxlg.zip'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Could not find tonka_html_3d_pack_zh1xsauxlg.zip. Checked: ${candidates.join(', ')}`);
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function listFilesRecursive(rootDir, baseDir = rootDir) {
  const results = [];
  if (!fs.existsSync(rootDir)) return results;
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath, baseDir));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, fullPath).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

function safeUnzip(zipPath, destDir) {
  // Validate zip entries for path traversal before extracting
  const listing = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);

  for (const entry of listing) {
    if (path.isAbsolute(entry) || entry.split('/').includes('..')) {
      throw new Error(`Unsafe zip entry path rejected: ${entry}`);
    }
  }

  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  execFileSync('unzip', ['-q', '-o', zipPath, '-d', destDir], { stdio: 'inherit' });
}

function copyDirVerbatim(srcDir, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  fs.cpSync(srcDir, destDir, { recursive: true, preserveTimestamps: true });
}

function main() {
  const zipPath = resolveZipPath();
  console.log(`[intake] Unpacking ${zipPath} -> ${assetsDir}`);
  safeUnzip(zipPath, assetsDir);

  const srcMediaDir = path.join(assetsDir, 'media');
  if (!fs.existsSync(srcMediaDir)) {
    throw new Error(`Expected unpacked media directory at ${srcMediaDir}`);
  }

  console.log(`[intake] Copying media subtree verbatim -> ${publicMediaDir}`);
  copyDirVerbatim(srcMediaDir, publicMediaDir);

  const srcFiles = listFilesRecursive(srcMediaDir);
  const dstFiles = listFilesRecursive(publicMediaDir);

  if (srcFiles.length !== 63 || dstFiles.length !== 63) {
    throw new Error(`Expected 63 media files, found src=${srcFiles.length}, dst=${dstFiles.length}`);
  }

  for (let i = 0; i < srcFiles.length; i += 1) {
    const rel = srcFiles[i];
    if (rel !== dstFiles[i]) {
      throw new Error(`File list mismatch at index ${i}: ${rel} vs ${dstFiles[i]}`);
    }
    const srcHash = sha256File(path.join(srcMediaDir, rel));
    const dstHash = sha256File(path.join(publicMediaDir, rel));
    if (srcHash !== dstHash) {
      throw new Error(`SHA-256 mismatch for ${rel}`);
    }
  }

  console.log(`[intake] Verified ${dstFiles.length} media files byte-for-byte.`);
}

main();
