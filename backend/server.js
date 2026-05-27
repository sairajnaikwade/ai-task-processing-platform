require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./src/config/db');
const { connectRedis } = require('./src/config/redis');
const authRoutes = require('./src/routes/authRoutes');
const taskRoutes = require('./src/routes/taskRoutes');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Database Connections
connectDB();
connectRedis();

// Security Middlewares
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*', // Configurable CORS origin
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parser
app.use(express.json());

// Kubernetes / General Liveness and Readiness Probe Endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Register Router Endpoints
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

// Fallback Route for Undefined Enpoints
app.use('*', (req, res, next) => {
  const error = new Error(`Resource ${req.originalUrl} not found`);
  error.status = 404;
  next(error);
});

// Centralized error handling
app.use(errorHandler);

// Launch Express Server
app.listen(PORT, () => {
  console.log(`===================================================`);
  console.log(` AI Task Processing Platform API running on port ${PORT}`);
  console.log(` Mode: ${process.env.NODE_ENV || 'development'}`);
  console.log(`===================================================`);
});

// Handle uncaught exceptions and promise rejections gracefully
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});
