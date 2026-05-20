import fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

import { config } from './config';
import { authRoutes } from './modules/auth/auth.routes';
import { farmerRoutes } from './modules/farmers/farmers.routes';
import { paymentRoutes } from './modules/payments/payments.routes';
import { settingsRoutes } from './modules/settings/settings.routes';
import { smsRoutes } from './modules/sms/sms.routes';
import { auditRoutes } from './modules/audit/audit.routes';
import { industrialRoutes } from './modules/industrial/industrial.routes';
import { reportsRoutes } from './modules/reports/reports.routes';
import { analyticsRoutes } from './modules/analytics/analytics.routes';

// Create Fastify server instance
export function createServer(): FastifyInstance {
  const app = fastify({
    logger: config.environment === 'development' ? {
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
  app.register(cors, {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // 2. Register JWT Authentication
  app.register(jwt, {
    secret: config.jwtSecret,
  });

  // 3. Register Multipart Form Upload Handler
  app.register(multipart, {
    limits: {
      fieldNameSize: 100, // Max field name size in bytes
      fieldSize: 1000000, // Max field value size in bytes (1MB)
      fileSize: 10485760, // Max file size in bytes (10MB)
      files: 1,           // Max number of files
    },
  });

  // 4. Custom Local File Server (Static Fallback for Cloudinary)
  app.get('/uploads/:filename', async (request, reply) => {
    const { filename } = request.params as { filename: string };
    const filePath = path.join(__dirname, '../../uploads', filename);

    if (!fs.existsSync(filePath)) {
      reply.status(404).send({ error: 'Not Found', message: 'Uploaded file not found' });
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.pdf') contentType = 'application/pdf';

    const stream = fs.createReadStream(filePath);
    reply.type(contentType);
    return reply.send(stream);
  });

  // 5. Centralized Error Handler (Translates Zod schema validations)
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof z.ZodError) {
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
      message: config.environment === 'development' ? error.message : 'An unexpected backend exception occurred.',
    });
  });

  // 6. Bind Application REST Sub-routers
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(farmerRoutes, { prefix: '/api/farmers' });
  app.register(paymentRoutes, { prefix: '/api/payments' });
  app.register(settingsRoutes, { prefix: '/api/settings' });
  app.register(smsRoutes, { prefix: '/api/sms' });
  app.register(auditRoutes, { prefix: '/api/audit' });
  app.register(industrialRoutes, { prefix: '/api/industrial' });
  app.register(reportsRoutes, { prefix: '/api/reports' });
  app.register(analyticsRoutes, { prefix: '/api/analytics' });

  // Health check endpoint
  app.get('/health', async () => {
    return { status: 'healthy', timestamp: new Date().toISOString(), version: '1.0.0' };
  });

  return app;
}
