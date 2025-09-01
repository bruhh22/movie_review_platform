const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Import configuration and database
const config = require('./config/config');
const { connectDB, healthCheck } = require('./config/db');

// Import middleware
const {
    corsConfig,
    helmetConfig,
    generalRateLimit,
    requestLogger,
    maintenanceMode,
    validateApiVersion,
    auth,
    optionalAuth,
    requireAdmin,
    authRateLimit,
    handleUploadError,
    errorHandler,
    notFound,
    handleTimeout,
    logError,
    sanitizeError
} = require('./middleware');

// Import routes
const movieRoutes = require('./routes/movieRoutes');
const userRoutes = require('./routes/userRoutes');
const reviewRoutes = require('./routes/reviewRoutes');

// Import utilities for server operations
const { validateEmailConfig } = require('./src/utils/email');

// Create Express application
const app = express();

// ===== TRUST PROXY CONFIGURATION =====
// Important for apps behind reverse proxies (nginx, Heroku, etc.)
app.set('trust proxy', 1);

// ===== EARLY MIDDLEWARE (Infrastructure & Security) =====

// Request timeout handling (30 seconds)
app.use(handleTimeout);

// Maintenance mode check
app.use(maintenanceMode);

// API version validation
app.use(validateApiVersion);

// Security headers with Helmet
app.use(helmetConfig);

// CORS configuration
app.use(corsConfig);

// Response compression
app.use(compression({
    filter: (req, res) => {
        // Don't compress responses with this request header
        if (req.headers['x-no-compression']) {
            return false;
        }
        // Fallback to standard filter function
        return compression.filter(req, res);
    },
    level: 6, // Compression level (1-9)
    threshold: 1024 // Only compress responses larger than 1KB
}));

// Rate limiting (apply to all requests)
app.use('/api/', generalRateLimit);

// ===== LOGGING MIDDLEWARE =====
app.use(requestLogger());

// ===== BODY PARSING MIDDLEWARE =====
app.use(express.json({
    limit: '10mb',
    verify: (req, res, buf) => {
        // Store raw body for webhook verification if needed
        req.rawBody = buf;
    }
}));

app.use(express.urlencoded({
    extended: true,
    limit: '10mb'
}));

// ===== STATIC FILE SERVING =====
// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
    maxAge: '1d', // Cache for 1 day
    etag: true,
    lastModified: true
}));

// Serve static assets (if you have any)
app.use('/public', express.static(path.join(__dirname, 'public')));

// ===== FILE UPLOAD ERROR HANDLING =====
app.use(handleUploadError);

// ===== HEALTH CHECK ENDPOINTS =====
// Basic health check
app.get('/health', async (req, res) => {
    try {
        const dbHealth = await healthCheck();
        const emailConfigValid = await validateEmailConfig();

        const healthData = {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            environment: config.server.env,
            version: process.env.npm_package_version || '1.0.0',
            node_version: process.version,
            database: dbHealth ? 'connected' : 'disconnected',
            email_config: emailConfigValid ? 'valid' : 'invalid',
            memory_usage: process.memoryUsage(),
            services: {
                database: dbHealth,
                email: emailConfigValid
            }
        };

        // Return 503 if critical services are down
        const statusCode = dbHealth ? 200 : 503;
        res.status(statusCode).json(healthData);

    } catch (error) {
        console.error('Health check failed:', error);
        res.status(503).json({
            status: 'error',
            timestamp: new Date().toISOString(),
            error: 'Health check failed'
        });
    }
});

// Detailed status endpoint (for monitoring tools)
app.get('/status', async (req, res) => {
    try {
        const [dbHealth] = await Promise.all([
            healthCheck()
        ]);

        res.json({
            application: {
                name: 'Movie Review Platform API',
                version: process.env.npm_package_version || '1.0.0',
                environment: config.server.env,
                uptime: process.uptime(),
                timestamp: new Date().toISOString()
            },
            system: {
                platform: process.platform,
                arch: process.arch,
                node_version: process.version,
                memory: process.memoryUsage(),
                cpu_usage: process.cpuUsage()
            },
            services: {
                database: {
                    status: dbHealth ? 'healthy' : 'unhealthy',
                    connected: dbHealth
                }
            }
        });
    } catch (error) {
        res.status(500).json({
            status: 'error',
            message: 'Status check failed',
            error: error.message
        });
    }
});

// ===== API DOCUMENTATION ENDPOINT =====
app.get('/api', (req, res) => {
    res.json({
        name: 'Movie Review Platform API',
        version: '1.0.0',
        description: 'RESTful API for movie reviews, ratings, and user management',
        documentation: {
            swagger: '/api/docs', // Future Swagger documentation
            postman: 'https://documenter.getpostman.com/your-collection'
        },
        endpoints: {
            movies: {
                base: '/api/movies',
                description: 'Movie operations (CRUD, search, filtering)',
                methods: ['GET', 'POST', 'PUT', 'DELETE']
            },
            users: {
                base: '/api/users',
                description: 'User management and authentication',
                methods: ['GET', 'POST', 'PUT', 'DELETE']
            },
            reviews: {
                base: '/api/reviews',
                description: 'Movie reviews and ratings',
                methods: ['GET', 'POST', 'PUT', 'DELETE']
            }
        },
        authentication: {
            type: 'JWT Bearer Token',
            header: 'Authorization: Bearer <token>',
            endpoints: {
                login: 'POST /api/users/login',
                register: 'POST /api/users/register',
                refresh: 'POST /api/users/refresh-token'
            }
        },
        rate_limits: {
            general: '200 requests per 15 minutes',
            authentication: '5 requests per 15 minutes',
            admin: '50 requests per 15 minutes'
        },
        contact: {
            support: 'support@moviereview.com',
            github: 'https://github.com/your-username/movie-review-platform'
        }
    });
});

// ===== API ROUTES =====

// Authentication routes (with special rate limiting)
app.use('/api/auth', authRateLimit, userRoutes);

// Main API routes
app.use('/api/movies', optionalAuth, movieRoutes);
app.use('/api/users', userRoutes);
app.use('/api/reviews', optionalAuth, reviewRoutes);

// Admin routes (require authentication and admin role)
app.use('/api/admin', auth, requireAdmin, (req, res) => {
    res.json({
        message: 'Admin panel access granted',
        user: {
            id: req.user.id,
            username: req.user.username,
            role: req.user.role
        },
        endpoints: {
            users: '/api/admin/users',
            movies: '/api/admin/movies',
            reviews: '/api/admin/reviews',
            system: '/api/admin/system'
        }
    });
});

// ===== CATCH-ALL FOR SPA ROUTING (if serving frontend) =====
if (config.server.env === 'production' && process.env.SERVE_FRONTEND === 'true') {
    // Serve React app static files
    app.use(express.static(path.join(__dirname, '../frontend/build')));

    // Handle React routing, return all requests to React app
    app.get('*', (req, res) => {
        res.sendFile(path.join(__dirname, '../frontend/build/index.html'));
    });
}

// ===== ERROR HANDLING MIDDLEWARE (Always Last) =====

// Log errors before handling them
app.use(logError);

// Sanitize errors for production
app.use(sanitizeError);

// Handle 404 - Resource not found
app.use(notFound);

// Global error handler (must be last)
app.use(errorHandler);

// ===== GRACEFUL SHUTDOWN HANDLING =====
const gracefulShutdown = (signal) => {
    console.log(`\n🛑 ${signal} received, shutting down gracefully...`);

    server.close((err) => {
        if (err) {
            console.error('❌ Error during server shutdown:', err);
            process.exit(1);
        }

        console.log('✅ HTTP server closed');

        // Close database connection
        const mongoose = require('mongoose');
        mongoose.connection.close(() => {
            console.log('✅ Database connection closed');
            process.exit(0);
        });
    });

    // Force close server after 30 seconds
    setTimeout(() => {
        console.error('❌ Forcefully shutting down after timeout');
        process.exit(1);
    }, 30000);
};

// ===== START SERVER =====
let server;

async function startServer() {
    try {
        console.log('🚀 Starting Movie Review Platform API...');
        console.log(`📍 Environment: ${config.server.env}`);
        console.log(`🔧 Node Version: ${process.version}`);

        // Validate environment variables
        if (!config.jwt.secret) {
            throw new Error('JWT_SECRET is required');
        }

        if (!config.database.uri) {
            throw new Error('DATABASE_URI is required');
        }

        // Connect to database
        console.log('📊 Connecting to database...');
        await connectDB();
        console.log('✅ Database connected successfully');

        // Validate email configuration (non-blocking)
        try {
            await validateEmailConfig();
            console.log('✅ Email configuration validated');
        } catch (emailError) {
            console.warn('⚠️  Email configuration invalid:', emailError.message);
        }

        // Start HTTP server
        const PORT = config.server.port;
        const HOST = config.server.host || '0.0.0.0';

        server = app.listen(PORT, HOST, () => {
            console.log(`\n🎬 Movie Review Platform API is running!`);
            console.log(`🌐 Server: http://${HOST}:${PORT}`);
            console.log(`🏥 Health Check: http://${HOST}:${PORT}/health`);
            console.log(`📚 API Documentation: http://${HOST}:${PORT}/api`);
            console.log(`⏰ Started at: ${new Date().toISOString()}`);

            console.log(`\n🔗 API Endpoints:`);
            console.log(`   🎥 Movies: http://${HOST}:${PORT}/api/movies`);
            console.log(`   👤 Users: http://${HOST}:${PORT}/api/users`);
            console.log(`   ⭐ Reviews: http://${HOST}:${PORT}/api/reviews`);
            console.log(`   🔐 Auth: http://${HOST}:${PORT}/api/auth`);
            console.log(`   👑 Admin: http://${HOST}:${PORT}/api/admin`);

            console.log(`\n🛡️  Security Features:`);
            console.log(`   ✅ CORS enabled`);
            console.log(`   ✅ Rate limiting active (${config.security?.rateLimitMax || 200} req/15min)`);
            console.log(`   ✅ Security headers configured`);
            console.log(`   ✅ JWT authentication`);
            console.log(`   ✅ Input validation & sanitization`);
            console.log(`   ✅ File upload protection`);

            console.log(`\n📊 Monitoring:`);
            console.log(`   ✅ Request logging enabled`);
            console.log(`   ✅ Error tracking active`);
            console.log(`   ✅ Health checks available`);
            console.log(`   ✅ Performance monitoring ready`);

            if (config.server.env === 'development') {
                console.log(`\n🔧 Development Mode:`);
                console.log(`   📧 Email logging enabled (check console)`);
                console.log(`   🔍 Detailed error messages`);
                console.log(`   🚫 CORS restrictions relaxed`);
            }
        });

        // Handle server errors
        server.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.error(`❌ Port ${PORT} is already in use`);
                console.log(`💡 Try using a different port: PORT=3001 npm start`);
                process.exit(1);
            } else if (error.code === 'EACCES') {
                console.error(`❌ Permission denied for port ${PORT}`);
                console.log(`💡 Try using a port > 1024 or run with sudo (not recommended)`);
                process.exit(1);
            } else {
                console.error('❌ Server error:', error);
                throw error;
            }
        });

        // Server is ready
        if (config.server.env === 'development') {
            console.log(`\n🎯 Quick Test Commands:`);
            console.log(`   curl http://${HOST}:${PORT}/health`);
            console.log(`   curl http://${HOST}:${PORT}/api`);
            console.log(`   curl -X POST http://${HOST}:${PORT}/api/users/register -H "Content-Type: application/json" -d '{"username":"test","email":"test@example.com","password":"Test123!"}'`);
        }

    } catch (error) {
        console.error('💥 Failed to start server:', error.message);

        if (error.message.includes('JWT_SECRET')) {
            console.log(`💡 Add JWT_SECRET to your .env file`);
        }

        if (error.message.includes('DATABASE_URI')) {
            console.log(`💡 Add DATABASE_URI to your .env file`);
        }

        process.exit(1);
    }
}

// ===== PROCESS EVENT HANDLERS =====

// Graceful shutdown on termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('💥 Uncaught Exception:', error);
    console.error('Stack:', error.stack);

    if (server) {
        gracefulShutdown('UNCAUGHT_EXCEPTION');
    } else {
        process.exit(1);
    }
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    console.error('💥 Unhandled Rejection at:', promise);
    console.error('Reason:', reason);

    if (server) {
        gracefulShutdown('UNHANDLED_REJECTION');
    } else {
        process.exit(1);
    }
});

// Export app for testing
module.exports = app;

// Start the server if this file is run directly
if (require.main === module) {
    startServer();
}
