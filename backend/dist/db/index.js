"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.query = query;
exports.getTransactionClient = getTransactionClient;
const pg_1 = require("pg");
const config_1 = require("../config");
// Create a connection pool to PostgreSQL using DATABASE_URL
exports.pool = new pg_1.Pool({
    connectionString: config_1.config.databaseUrl,
    // Configure pool settings suitable for production-grade REST APIs
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
});
exports.pool.on('error', (err) => {
    console.error('Unexpected error on idle PostgreSQL client:', err);
});
// A helper function for single raw queries
async function query(text, params) {
    const start = Date.now();
    try {
        const res = await exports.pool.query(text, params);
        const duration = Date.now() - start;
        if (config_1.config.environment === 'development') {
            console.log('Executed query', { text, duration, rows: res.rowCount });
        }
        return res;
    }
    catch (error) {
        console.error('Database query error:', { text, error });
        throw error;
    }
}
// Transaction client helper to ensure database consistency during compound writes
async function getTransactionClient() {
    const client = await exports.pool.connect();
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
