import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const stashDir = join(root, '.static-stash');

const serverOnlyPaths = [
  {
    src: join(root, 'src', 'app', 'api'),
    dest: join(stashDir, 'api'),
  },
  {
    src: join(root, 'src', 'app', 'auth', 'callback'),
    dest: join(stashDir, 'auth-callback'),
  },
];

function stashServerRoutes() {
  mkdirSync(stashDir, { recursive: true });
  for (const entry of serverOnlyPaths) {
    if (existsSync(entry.src)) {
      renameSync(entry.src, entry.dest);
    }
  }
}

function restoreServerRoutes() {
  for (const entry of serverOnlyPaths) {
    if (existsSync(entry.dest) && !existsSync(entry.src)) {
      renameSync(entry.dest, entry.src);
    }
  }
  rmSync(stashDir, { recursive: true, force: true });
}

try {
  stashServerRoutes();
  execSync('npx next build', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_OUTPUT_EXPORT: 'true',
    },
  });
} finally {
  restoreServerRoutes();
}
