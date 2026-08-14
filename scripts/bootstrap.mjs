import { spawnSync } from 'node:child_process';
for (const script of ['migrate.mjs','seed.mjs']) {
  const r = spawnSync(process.execPath, [`scripts/${script}`], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
