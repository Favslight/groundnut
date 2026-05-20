import { Pool, QueryResult, QueryResultRow } from 'pg';
import { config } from '../config';

// Create a connection pool to PostgreSQL using DATABASE_URL
export const pool = new Pool({
  connectionString: config.databaseUrl,
  // Configure pool settings suitable for production-grade REST APIs
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

// A helper function for single raw queries
export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  try {
    const res = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    if (config.environment === 'development') {
      console.log('Executed query', { text, duration, rows: res.rowCount });
    }
    return res;
  } catch (error) {
    console.error('Database query error:', { text, error });
    throw error;
  }
}

// Transaction client helper to ensure database consistency during compound writes
export async function getTransactionClient() {
  const client = await pool.connect();
  const queryFn = client.query.bind(client);
  
  const begin = () => client.query('BEGIN');
  const commit = () => client.query('COMMIT');
  const rollback = () => client.query('ROLLBACK');
  const release = () => client.release();
  
  return {
    client,
    query: queryFn,
    begin,
    commit,
    rollback,
    release
  };
}
