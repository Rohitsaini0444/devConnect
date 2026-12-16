
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const http = require('http');
require('dotenv').config();

// Middlewares
const { userAuth } = require('./middlewares/auth');
const httpLogger = require('./middlewares/httpLogger');

// Routes
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const requestRoutes = require('./routes/requests');
const userRoutes = require('./routes/user');
const paymentRoutes = require('./routes/payment');
const chatRoutes = require('./routes/chat');

// Database
const connectDB = require('./config/database');

// Helpers and utilities
const { startWeeklyReportsScheduler } = require('./helpers/reports');
const initializeSocket = require('./utils/socket');

// Logger
const logger = require('./config/logger');

const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT) || 3000;

// --------------------------------------------------
// CORS CONFIGURATION
// --------------------------------------------------

const allowedOrigins = (
  process.env.WHITE_LISTED_URLS || 'http://localhost:5173'
)
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests without an Origin header.
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    logger.warn({ origin }, 'Blocked by CORS policy');

    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS']
}));

// --------------------------------------------------
// GLOBAL MIDDLEWARE
// --------------------------------------------------

app.use(httpLogger);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

// --------------------------------------------------
// HEALTH CHECK
// --------------------------------------------------
let isShuttingDown = false;

app.get('/health', (req, res) => {
  if (isShuttingDown) {
    return res.status(503).json({
      status: 'SHUTTING_DOWN'
    });
  }

  res.status(200).json({
    status: 'OK',
    service: 'DevConnect backend',
    timestamp: new Date().toISOString()
  });
});

// --------------------------------------------------
// API ROUTES
// --------------------------------------------------

app.use('/auth', authRoutes);

app.use('/profile', userAuth, profileRoutes);

app.use('/request', userAuth, requestRoutes);

app.use('/user', userAuth, userRoutes);

app.use('/payment', paymentRoutes);

app.use('/chat', userAuth, chatRoutes);

// --------------------------------------------------
// 404 HANDLER
// --------------------------------------------------

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// --------------------------------------------------
// GLOBAL ERROR HANDLER
// --------------------------------------------------

app.use((err, req, res, next) => {
  logger.error({ err }, 'Request error');

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.status || err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500
      ? 'Internal server error'
      : err.message
  });
});

// --------------------------------------------------
// START APPLICATION
// --------------------------------------------------

async function startServer() {
  try {
    logger.info('DevConnect application initialization started');

    // Connect MongoDB before accepting traffic.
    await connectDB();

    logger.info('MongoDB connection established');

    // Initialize Socket.IO before listening.
    initializeSocket(server);

    // Start weekly reports scheduler.
    // TODO (SCALABILITY): Before running multiple DevConnect instances/replicas if i got with microservices architecture,
    //  then this scheduler should be moved to a separate service to avoid duplicate reports.
    startWeeklyReportsScheduler();

    // Start HTTP server.
    await new Promise((resolve, reject) => {
      server.once('error', reject);

      server.listen(PORT, '0.0.0.0', () => {
        server.removeListener('error', reject);
        resolve();
      });
    });

    logger.info(
      { port: PORT },
      'DevConnect server started successfully'
    );

  } catch (err) {
    logger.fatal({ err }, 'DevConnect startup failed');
    process.exit(1);
  }
}

// --------------------------------------------------
// GRACEFUL SHUTDOWN
// --------------------------------------------------

async function shutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;

  logger.info({ signal }, 'Shutdown initiated');

  const forceExitTimer = setTimeout(() => {
    logger.fatal('Graceful shutdown timed out');
    process.exit(1);
  }, 10000);

  forceExitTimer.unref();

  try {
    // Stop accepting new HTTP connections.
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close(err => {
          if (err) return reject(err);
          resolve();
        });
      });
    }

    // Close MongoDB connection.
    const mongoose = require('mongoose');
    await mongoose.disconnect();

    logger.info('DevConnect shutdown completed');

    clearTimeout(forceExitTimer);
    process.exit(0);

  } catch (err) {
    logger.error({ err }, 'Error during shutdown');

    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));


// --------------------------------------------------
// PROCESS ERROR HANDLING
// --------------------------------------------------

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');

  // Treat an unhandled rejection as a fatal application error.
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');

  // Do not continue running in an unknown application state.
  shutdown('uncaughtException');
});


startServer();

module.exports = { app, server };
