import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
  max: 10,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
  keepAlive: true,
});

// A remote database may close an idle socket. pg removes that client from the
// pool, but an unhandled Pool 'error' event would otherwise terminate Node.
pool.on('error', (error) => {
  console.error('Unexpected error from an idle PostgreSQL connection:', {
    code: error.code,
    message: error.message,
  });
});
