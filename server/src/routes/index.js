import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { getDatabaseStatus } from '../config/db.js';
import * as authController from '../controllers/authController.js';
import * as componentController from '../controllers/componentController.js';
import * as dependencyController from '../controllers/dependencyController.js';
import * as graphController from '../controllers/graphController.js';
import * as simulationController from '../controllers/simulationController.js';
import * as riskController from '../controllers/riskController.js';
import * as mitigationController from '../controllers/mitigationController.js';
import * as dashboardController from '../controllers/dashboardController.js';
import * as reportController from '../controllers/reportController.js';

const router = express.Router();

// Rate limiter for authentication endpoints to protect against brute force
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again shortly.',
  },
});

// Public health-check endpoint
router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'dependency-radar-api',
    timestamp: new Date().toISOString(),
    database: getDatabaseStatus(),
  });
});

// Authentication
router.post('/auth/register', authLimiter, authController.register);
router.post('/auth/login', authLimiter, authController.login);
router.post('/auth/demo', authLimiter, authController.launchDemoWorkspace);
router.post('/auth/demo/reseed', requireAuth, authController.reseedDemoWorkspace);
router.post('/auth/logout', authController.logout);
router.get('/auth/me', requireAuth, authController.me);
router.put('/auth/workspace', requireAuth, authController.updateWorkspace);

// Components
router.get('/components', requireAuth, componentController.listComponents);
router.post('/components', requireAuth, componentController.createComponent);
router.get('/components/:id', requireAuth, componentController.getComponent);
router.put('/components/:id', requireAuth, componentController.updateComponent);
router.delete('/components/:id', requireAuth, componentController.deleteComponent);

// Dependencies
router.get('/dependencies', requireAuth, dependencyController.listDependencies);
router.post('/dependencies', requireAuth, dependencyController.createDependency);
router.put('/dependencies/:id', requireAuth, dependencyController.updateDependency);
router.delete('/dependencies/:id', requireAuth, dependencyController.deleteDependency);

// Graph
router.get('/graph', requireAuth, graphController.getGraph);

// Simulations
router.get('/simulations', requireAuth, simulationController.listSimulations);
router.post('/simulations', requireAuth, simulationController.createSimulation);
router.get('/simulations/:id', requireAuth, simulationController.getSimulation);

// Risks & SPOF
router.get('/risks', requireAuth, riskController.getRisks);
router.get('/risks/single-points-of-failure', requireAuth, riskController.getSinglePointsOfFailure);

// Mitigations
router.get('/mitigations', requireAuth, mitigationController.listMitigations);
router.post('/mitigations', requireAuth, mitigationController.createMitigation);
router.put('/mitigations/:id', requireAuth, mitigationController.updateMitigation);
router.delete('/mitigations/:id', requireAuth, mitigationController.deleteMitigation);

// Dashboard
router.get('/dashboard/summary', requireAuth, dashboardController.getDashboardSummary);
router.get('/dashboard/activity', requireAuth, dashboardController.getDashboardActivity);

// Reports & CSV export
router.get('/reports/summary', requireAuth, reportController.getReportsSummary);
router.get('/reports/components.csv', requireAuth, reportController.exportComponentsCsv);
router.get('/reports/dependencies.csv', requireAuth, reportController.exportDependenciesCsv);

export default router;
