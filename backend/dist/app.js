"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createServer = createServer;
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const multipart_1 = __importDefault(require("@fastify/multipart"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const zod_1 = require("zod");
const config_1 = require("./config");
const auth_routes_1 = require("./modules/auth/auth.routes");
const farmers_routes_1 = require("./modules/farmers/farmers.routes");
const payments_routes_1 = require("./modules/payments/payments.routes");
const settings_routes_1 = require("./modules/settings/settings.routes");
const sms_routes_1 = require("./modules/sms/sms.routes");
const audit_routes_1 = require("./modules/audit/audit.routes");
const industrial_routes_1 = require("./modules/industrial/industrial.routes");
const reports_routes_1 = require("./modules/reports/reports.routes");
const analytics_routes_1 = require("./modules/analytics/analytics.routes");
// Create Fastify server instance
function createServer() {
    const app = (0, fastify_1.default)({
        logger: config_1.config.environment === 'development' ? {
            transport: {
                target: 'pino-pretty',
                options: {
                    translateTime: 'HH:MM:ss Z',
                    ignore: 'pid,hostname',
                },
            },
        } : true,
    });
    // 1. Enable CORS for Frontend communication
    app.register(cors_1.default, {
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    });
    // 2. Register JWT Authentication
    app.register(jwt_1.default, {
        secret: config_1.config.jwtSecret,
    });
    // 3. Register Multipart Form Upload Handler
    app.register(multipart_1.default, {
        limits: {
            fieldNameSize: 100, // Max field name size in bytes
            fieldSize: 1000000, // Max field value size in bytes (1MB)
            fileSize: 10485760, // Max file size in bytes (10MB)
            files: 1, // Max number of files
        },
    });
    // 4. Custom Local File Server (Static Fallback for Cloudinary)
    app.get('/uploads/:filename', async (request, reply) => {
        const { filename } = request.params;
        const filePath = path_1.default.join(__dirname, '../../uploads', filename);
        if (!fs_1.default.existsSync(filePath)) {
            reply.status(404).send({ error: 'Not Found', message: 'Uploaded file not found' });
            return;
        }
        const ext = path_1.default.extname(filename).toLowerCase();
        let contentType = 'application/octet-stream';
        if (ext === '.jpg' || ext === '.jpeg')
            contentType = 'image/jpeg';
        else if (ext === '.png')
            contentType = 'image/png';
        else if (ext === '.pdf')
            contentType = 'application/pdf';
        const stream = fs_1.default.createReadStream(filePath);
        reply.type(contentType);
        return reply.send(stream);
    });
    // 5. Centralized Error Handler (Translates Zod schema validations)
    app.setErrorHandler((error, request, reply) => {
        if (error instanceof zod_1.z.ZodError) {
            reply.status(400).send({
                error: 'Validation Error',
                message: 'Request body failed validation schema checks.',
                details: error.flatten().fieldErrors,
            });
            return;
        }
        if (error.statusCode) {
            reply.status(error.statusCode).send({
                error: error.name || 'API Error',
                message: error.message,
            });
            return;
        }
        app.log.error(error);
        reply.status(500).send({
            error: 'Internal Server Error',
            message: config_1.config.environment === 'development' ? error.message : 'An unexpected backend exception occurred.',
        });
    });
    // 6. Bind Application REST Sub-routers
    app.register(auth_routes_1.authRoutes, { prefix: '/api/auth' });
    app.register(farmers_routes_1.farmerRoutes, { prefix: '/api/farmers' });
    app.register(payments_routes_1.paymentRoutes, { prefix: '/api/payments' });
    app.register(settings_routes_1.settingsRoutes, { prefix: '/api/settings' });
    app.register(sms_routes_1.smsRoutes, { prefix: '/api/sms' });
    app.register(audit_routes_1.auditRoutes, { prefix: '/api/audit' });
    app.register(industrial_routes_1.industrialRoutes, { prefix: '/api/industrial' });
    app.register(reports_routes_1.reportsRoutes, { prefix: '/api/reports' });
    app.register(analytics_routes_1.analyticsRoutes, { prefix: '/api/analytics' });
    // Health check endpoint
    app.get('/health', async () => {
        return { status: 'healthy', timestamp: new Date().toISOString(), version: '1.0.0' };
    });
    return app;
}
