import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

const { Client } = pg;
const ssl = String(process.env.DB_SSL || 'false').toLowerCase() === 'true' ? { rejectUnauthorized: false } : undefined;
const client = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl
});

await client.connect();
try {
  await client.query('SELECT pg_advisory_lock(817260501)');
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

  const dir = path.resolve('database/migrations');
  const files = (await fs.readdir(dir)).filter(f => f.endsWith('.sql')).sort();
  for (const filename of files) {
    const done = await client.query('SELECT 1 FROM schema_migrations WHERE filename=$1', [filename]);
    if (done.rowCount) continue;
    const sql = await fs.readFile(path.join(dir, filename), 'utf8');
    console.log(`Applying ${filename}`);
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(filename) VALUES($1)', [filename]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }
  console.log('Database migrations complete.');
} finally {
  await client.query('SELECT pg_advisory_unlock(817260501)').catch(() => {});
  await client.end();
}
