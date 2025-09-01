const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('../config/config');
const { ipKeyGenerator } = require('express-rate-limit');
/**
 * Helmet configuration for security headers
 */
const helmetConfig = helmet({
    // Content Security Policy
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https:"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:", "http:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", "https:", "data:"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },

    // HTTP Strict Transport Security
    hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true
    },

    // X-Frame-Options
    frameguard: { action: 'deny' },

    // X-Content-Type-Options
    noSniff: true,

    // X-XSS-Protection
    xssFilter: true,

    // Referrer Policy
    referrerPolicy: { policy: 'same-origin' }
});

/**
 * General rate limiting
 */
const generalRateLimit = rateLimit({
    windowMs: config.security.rateLimitWindow, // 15 minutes
    max: config.security.rateLimitMax, // requests per window
    message: {
        success: false,
        message: 'Too many requests from this IP, please try again later.',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true, // Return rate limit info in headers
    legacyHeaders: false,

    // Skip rate limiting for successful requests in development
    skipSuccessfulRequests: config.server.env === 'development',

    // Custom key generator (could include user ID for authenticated requests)
    keyGenerator: (req) => {
        // // Use user ID + IP for authenticated requests, just IP for anonymous
        // return req.user ? `${req.user.id}-${req.ip}` : req.ip;

        // chatgpt response✅ Use ipKeyGenerator for IPv6 compatibility
        const ip = ipKeyGenerator(req);
        return req.user ? `${req.user.id}-${ip}` : ip;

        // if (req.user) {
        //     return `${req.user.id}-${ipKeyGenerator(req)}`;
        // }
        // return ipKeyGenerator(req);
    },

    // Custom handler for rate limit exceeded
    handler: (req, res) => {
        console.log(`Rate limit exceeded for IP: ${req.ip}, URL: ${req.originalUrl}`);
        res.status(429).json({
            success: false,
            message: 'Too many requests, please try again later.',
            code: 'RATE_LIMIT_EXCEEDED',
            retryAfter: Math.round(req.rateLimit.resetTime / 1000)
        });
    }
});

/**
 * Strict rate limiting for sensitive operations
 */
const strictRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 requests per window
    message: {
        success: false,
        message: 'Too many sensitive operations, please try again later.',
        code: 'STRICT_RATE_LIMIT'
    },
    skipSuccessfulRequests: false,
    // keyGenerator: (req) => req.ip
    keyGenerator: (req) => ipKeyGenerator(req) // ✅ fixed

});

/**
 * IP whitelist middleware
 * For admin operations in production
 */
const ipWhitelist = (allowedIPs = []) => {
    return (req, res, next) => {
        if (config.server.env === 'development') {
            return next(); // Skip in development
        }

        const clientIP = req.ip || req.connection.remoteAddress;

        if (allowedIPs.length === 0 || allowedIPs.includes(clientIP)) {
            next();
        } else {
            console.log(`Blocked IP attempt: ${clientIP} on ${req.originalUrl}`);
            res.status(403).json({
                success: false,
                message: 'Access denied from your IP address',
                code: 'IP_BLOCKED'
            });
        }
    };
};

/**
 * Request size limiter
 */
const requestSizeLimit = (limit = '10mb') => {
    return (req, res, next) => {
        if (req.headers['content-length'] &&
            parseInt(req.headers['content-length']) > parseSize(limit)) {
            return res.status(413).json({
                success: false,
                message: 'Request payload too large',
                code: 'PAYLOAD_TOO_LARGE'
            });
        }
        next();
    };
};

/**
 * Parse size string to bytes
 */
const parseSize = (size) => {
    const units = { b: 1, kb: 1024, mb: 1024 * 1024, gb: 1024 * 1024 * 1024 };
    const match = size.toString().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(\w*)$/);

    if (!match) return 0;

    const value = parseFloat(match[1]);
    const unit = match[2] || 'b';

    return Math.floor(value * (units[unit] || 1));
};

/**
 * API version validator
 */
const validateApiVersion = (req, res, next) => {
    const apiVersion = req.headers['api-version'] || req.query.version || '1.0';

    const supportedVersions = ['1.0', '1.1'];

    if (!supportedVersions.includes(apiVersion)) {
        return res.status(400).json({
            success: false,
            message: `Unsupported API version: ${apiVersion}`,
            code: 'UNSUPPORTED_VERSION',
            supportedVersions
        });
    }

    req.apiVersion = apiVersion;
    next();
};

/**
 * Maintenance mode middleware
 */
const maintenanceMode = (req, res, next) => {
    const isMaintenanceMode = process.env.MAINTENANCE_MODE === 'true';

    if (isMaintenanceMode) {
        // Allow admin access during maintenance
        if (req.user && req.user.role === 'admin') {
            return next();
        }

        return res.status(503).json({
            success: false,
            message: 'Service temporarily unavailable for maintenance',
            code: 'MAINTENANCE_MODE'
        });
    }

    next();
};

module.exports = {
    helmetConfig,
    generalRateLimit,
    strictRateLimit,
    ipWhitelist,
    requestSizeLimit,
    validateApiVersion,
    maintenanceMode
};