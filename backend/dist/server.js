"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const config_1 = require("./config");
const db_1 = require("./db");
const server = (0, app_1.createServer)();
async function start() {
    try {
        const port = config_1.config.port;
        const host = config_1.config.host;
        await server.listen({ port, host });
        console.log(`=======================================================`);
        console.log(`  GROUNDNUT INTELLIGENCE PLATFORM REST API RUNNING  `);
        console.log(`  URL: http://${host}:${port}                       `);
        console.log(`  Environment: ${config_1.config.environment}                 `);
        console.log(`=======================================================`);
    }
    catch (err) {
        server.log.error(err);
        process.exit(1);
    }
}
// Graceful Shutdown Handler
const closeGracefully = async (signal) => {
    console.log(`Received signal ${signal}. Starting graceful shutdown of Fastify API...`);
    try {
        // 1. Close Fastify Server
        await server.close();
        console.log('Fastify API server closed successfully.');
        // 2. Terminate Database Pool Connections
        await db_1.pool.end();
        console.log('PostgreSQL database pool terminated cleanly.');
        process.exit(0);
    }
    catch (error) {
        console.error('Error occurred during graceful shutdown operations:', error);
        process.exit(1);
    }
};
// Bind standard OS process signals
process.on('SIGINT', () => closeGracefully('SIGINT'));
process.on('SIGTERM', () => closeGracefully('SIGTERM'));
start();
