// Renames the single-file preview build output to its stable name.
// Windows-safe: paths resolved with fileURLToPath, never URL.pathname.
import { renameSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'preview', 'index.html');
const to = join(root, 'preview', 'brave-square.html');
if (!existsSync(from)) {
  console.error(`rename-preview: ${from} not found — did the vite build run?`);
  process.exit(1);
}
renameSync(from, to);
console.log(`preview: ${to} (${(statSync(to).size / 1024).toFixed(0)} KiB)`);
