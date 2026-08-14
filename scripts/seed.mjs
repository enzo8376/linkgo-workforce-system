import bcrypt from 'bcryptjs';
import pg from 'pg';
const { Client } = pg;
const username = process.env.SEED_ADMIN_USERNAME;
const password = process.env.SEED_ADMIN_PASSWORD;
if (!username || !password) {
  console.log('SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD not provided; skip admin seed.');
  process.exit(0);
}
if (password.length < 12) throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters.');
const ssl = String(process.env.DB_SSL || 'false').toLowerCase() === 'true' ? { rejectUnauthorized: false } : undefined;
const client = new Client({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD, ssl });
await client.connect();
try {
  const exists = await client.query("SELECT id FROM users WHERE role='SUPER_ADMIN' LIMIT 1");
  if (exists.rowCount) {
    console.log('SUPER_ADMIN already exists; seed skipped.');
  } else {
    const hash = await bcrypt.hash(password, 12);
    await client.query(`INSERT INTO users(username,password_hash,role,active,must_change_password)
      VALUES($1,$2,'SUPER_ADMIN',true,true)`, [username.toLowerCase(), hash]);
    console.log(`Created initial SUPER_ADMIN: ${username}`);
  }
} finally { await client.end(); }
