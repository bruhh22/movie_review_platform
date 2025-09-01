const morgan = require('morgan');
const config = require('../config/config');

/**
 * Custom Morgan token for user ID
 */
morgan.token('user-id', (req) => {
    return req.user ? req.user.id : 'anonymous';
});

/**
 * Custom Morgan token for user role
 */
morgan.token('user-role', (req) => {
    return req.user ? req.user.role : 'none';
});

/**
 * Custom Morgan token for request ID (if you implement request tracking)
 */
morgan.token('request-id', (req) => {
    return req.requestId || 'none';
});

/**
 * Custom Morgan token for response time in different format
 */
morgan.token('response-time-ms', (req, res) => {
    if (!res.responseTime) return 'n/a';
    return res.responseTime + 'ms';
});

/**
 * Development logging format
 */
const developmentFormat = ':method :url :status :response-time-ms - :user-id (:user-role)';

/**
 * Production logging format (more detailed)
 */
const productionFormat = ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" :response-time-ms (:user-role)';

/**
 * Combined format with user info
 */
const combinedWithUser = ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" :response-time (:user-role)';

/**
 * Custom format for API logging
 */
const apiLogFormat = '[:date[iso]] :method :url :status :response-time-ms :user-id :user-role :remote-addr ":user-agent"';

/**
 * Error-only logging stream
 */
const errorLogStream = {
    write: (message) => {
        // Only log errors (4xx and 5xx status codes)
        if (message.includes(' 4') || message.includes(' 5')) {
            console.error('HTTP Error:', message.trim());
        }
    }
};

/**
 * Success-only logging stream
 */
const successLogStream = {
    write: (message) => {
        // Only log successful requests (2xx and 3xx status codes)
        if (message.includes(' 2') || message.includes(' 3')) {
            console.log('HTTP Success:', message.trim());
        }
    }
};

/**
 * Skip logging for certain routes (health checks, static files, etc.)
 */
const skipLogging = (req, res) => {
    // Skip health check endpoints
    if (req.url === '/health' || req.url === '/ping') {
        return true;
    }

    // Skip static file requests
    if (req.url.match(/\.(css|js|jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot)$/)) {
        return true;
    }

    // Skip successful OPTIONS requests (CORS preflight)
    if (req.method === 'OPTIONS' && res.statusCode < 400) {
        return true;
    }

    return false;
};

/**
 * Request logging middleware based on environment
 */
const requestLogger = () => {
    if (config.server.env === 'development') {
        return morgan(developmentFormat, {
            skip: skipLogging
        });
    } else if (config.server.env === 'production') {
        return morgan(apiLogFormat, {
            skip: skipLogging,
            // In production, you might want to write to files or external logging service
            stream: process.stdout
        });
    } else {
        return morgan('combined', {
            skip: skipLogging
        });
    }
};

/**
 * Error logging middleware
 */
const errorLogger = morgan(productionFormat, {
    skip: (req, res) => res.statusCode < 400,
    stream: errorLogStream
});

/**
 * Success logging middleware
 */
const successLogger = morgan(apiLogFormat, {
    skip: (req, res) => res.statusCode >= 400,
    stream: successLogStream
});

/**
 * Custom request logger with detailed info
 */
const detailedLogger = (req, res, next) => {
    const startTime = Date.now();

    // Add request ID for tracking
    req.requestId = generateRequestId();

    // Log request start
    console.log(`[${new Date().toISOString()}] Started ${req.method} ${req.originalUrl} for ${req.ip} (ID: ${req.requestId})`);

    // Add response time tracking
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        const logLevel = res.statusCode >= 400 ? 'ERROR' : 'INFO';

        console.log(`[${new Date().toISOString()}] [${logLevel}] Completed ${req.method} ${req.originalUrl} with ${res.statusCode} in ${duration}ms (ID: ${req.requestId})`);

        // Log additional info for errors
        if (res.statusCode >= 400) {
            console.log(`[${new Date().toISOString()}] Error details - User: ${req.user?.id || 'anonymous'}, IP: ${req.ip}, UA: ${req.get('User-Agent')}`);
        }
    });

    next();
};

/**
 * Generate unique request ID
 */
const generateRequestId = () => {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
};

/**
 * Audit logging for sensitive operations
 */
const auditLogger = (action) => {
    return (req, res, next) => {
        const auditData = {
            timestamp: new Date().toISOString(),
            action,
            userId: req.user?.id,
            username: req.user?.username,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            url: req.originalUrl,
            method: req.method,
            params: req.params,
            query: req.query,
            // Don't log sensitive body data
            bodyKeys: req.body ? Object.keys(req.body) : []
        };

        // Log the audit event
        console.log('AUDIT:', JSON.stringify(auditData));

        // In production, send to audit logging service
        // Example: auditService.log(auditData);

        next();
    };
};

module.exports = {
    requestLogger,
    errorLogger,
    successLogger,
    detailedLogger,
    auditLogger,
    developmentFormat,
    productionFormat,
    apiLogFormat
};
