const config = require('../config/config');

/**
 * Global error handling middleware for Express
 * Catches all errors and sends appropriate responses
 * Should be the last middleware in the app
 */
const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;

    // Log error for debugging (in production, use proper logging service)
    console.error('Error Handler:', {
        message: err.message,
        stack: err.stack,
        url: req.originalUrl,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id,
        timestamp: new Date().toISOString()
    });

    // Mongoose bad ObjectId error
    if (err.name === 'CastError') {
        const message = 'Resource not found';
        error = {
            message,
            statusCode: 404,
            code: 'RESOURCE_NOT_FOUND'
        };
    }

    // Mongoose duplicate key error (11000)
    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern)[0];
        const message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
        error = {
            message,
            statusCode: 409,
            code: 'DUPLICATE_RESOURCE'
        };
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(val => ({
            field: val.path,
            message: val.message,
            value: val.value
        }));

        error = {
            message: 'Validation failed',
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            errors
        };
    }

    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        error = {
            message: 'Invalid token',
            statusCode: 401,
            code: 'INVALID_TOKEN'
        };
    }

    if (err.name === 'TokenExpiredError') {
        error = {
            message: 'Token has expired',
            statusCode: 401,
            code: 'TOKEN_EXPIRED'
        };
    }

    // Multer errors (file upload)
    if (err.code === 'LIMIT_FILE_SIZE') {
        error = {
            message: 'File too large',
            statusCode: 400,
            code: 'FILE_TOO_LARGE'
        };
    }

    if (err.code === 'LIMIT_FILE_COUNT') {
        error = {
            message: 'Too many files',
            statusCode: 400,
            code: 'TOO_MANY_FILES'
        };
    }

    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        error = {
            message: 'Unexpected file field',
            statusCode: 400,
            code: 'UNEXPECTED_FILE'
        };
    }

    // Rate limiting errors
    if (err.statusCode === 429) {
        error = {
            message: 'Too many requests, please try again later',
            statusCode: 429,
            code: 'RATE_LIMIT_EXCEEDED'
        };
    }

    // Express-validator errors (should be handled in routes, but just in case)
    if (err.type === 'validation') {
        error = {
            message: 'Validation failed',
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            errors: err.errors
        };
    }

    // Database connection errors
    if (err.name === 'MongoNetworkError' || err.name === 'MongoServerError') {
        error = {
            message: 'Database connection error',
            statusCode: 503,
            code: 'DATABASE_ERROR'
        };
    }

    // Default error response
    const statusCode = error.statusCode || err.statusCode || 500;
    const message = error.message || 'Internal Server Error';
    const code = error.code || 'INTERNAL_ERROR';

    // Prepare response object
    const response = {
        success: false,
        message,
        code
    };

    // Add validation errors if present
    if (error.errors) {
        response.errors = error.errors;
    }

    // Add error details in development mode
    if (config.server.env === 'development') {
        response.error = {
            message: err.message,
            stack: err.stack,
            name: err.name
        };
    }

    // Add request info for debugging
    if (config.server.env === 'development') {
        response.debug = {
            url: req.originalUrl,
            method: req.method,
            params: req.params,
            query: req.query,
            body: req.body && Object.keys(req.body).length > 0 ?
                // Hide sensitive data
                Object.keys(req.body).reduce((acc, key) => {
                    if (key.toLowerCase().includes('password')) {
                        acc[key] = '[HIDDEN]';
                    } else {
                        acc[key] = req.body[key];
                    }
                    return acc;
                }, {}) : undefined
        };
    }

    res.status(statusCode).json(response);
};

/**
 * Async error handler wrapper
 * Wraps async route handlers to catch errors and pass to error middleware
 * 
 * Usage: router.get('/route', asyncHandler(async (req, res) => { ... }))
 */
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * 404 Not Found handler
 * Should be placed before the error handler middleware
 */
const notFound = (req, res, next) => {
    const error = new Error(`Not Found - ${req.originalUrl}`);
    error.statusCode = 404;
    error.code = 'ROUTE_NOT_FOUND';
    next(error);
};

/**
 * Custom error class for application-specific errors
 */
class AppError extends Error {
    constructor(message, statusCode = 500, code = 'APP_ERROR') {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true;

        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Validation error handler
 * Specifically for express-validator errors
 */
const handleValidationErrors = (req, res, next) => {
    const { validationResult } = require('express-validator');
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const validationErrors = errors.array().map(error => ({
            field: error.path || error.param,
            message: error.msg,
            value: error.value,
            location: error.location
        }));

        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            code: 'VALIDATION_ERROR',
            errors: validationErrors
        });
    }

    next();
};

/**
 * CORS error handler
 * Handles CORS-related errors
 */
const handleCorsError = (err, req, res, next) => {
    if (err && err.message && err.message.includes('CORS')) {
        return res.status(403).json({
            success: false,
            message: 'CORS error: Request blocked by CORS policy',
            code: 'CORS_ERROR'
        });
    }
    next(err);
};

/**
 * Database connection error handler
 */
const handleDatabaseError = (err, req, res, next) => {
    if (err.name === 'MongoNetworkError' ||
        err.name === 'MongoServerError' ||
        err.message.includes('ECONNREFUSED')) {

        console.error('Database connection error:', err.message);

        return res.status(503).json({
            success: false,
            message: 'Service temporarily unavailable. Please try again later.',
            code: 'SERVICE_UNAVAILABLE'
        });
    }
    next(err);
};

/**
 * Request timeout handler
 */
const handleTimeout = (req, res, next) => {
    // Set timeout for requests (30 seconds)
    const timeout = setTimeout(() => {
        if (!res.headersSent) {
            res.status(408).json({
                success: false,
                message: 'Request timeout',
                code: 'REQUEST_TIMEOUT'
            });
        }
    }, 30000);

    // Clear timeout if response is sent
    res.on('finish', () => {
        clearTimeout(timeout);
    });

    res.on('close', () => {
        clearTimeout(timeout);
    });

    next();
};

/**
 * Security error handler
 * Handles common security-related errors
 */
const handleSecurityError = (err, req, res, next) => {
    // Rate limiting
    if (err.statusCode === 429) {
        return res.status(429).json({
            success: false,
            message: 'Too many requests. Please try again later.',
            code: 'RATE_LIMIT_EXCEEDED',
            retryAfter: err.retryAfter || 900 // 15 minutes default
        });
    }

    // Payload too large
    if (err.code === 'EBADCSRFTOKEN') {
        return res.status(403).json({
            success: false,
            message: 'Invalid CSRF token',
            code: 'INVALID_CSRF'
        });
    }

    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            success: false,
            message: 'Request payload too large',
            code: 'PAYLOAD_TOO_LARGE'
        });
    }

    next(err);
};

/**
 * Production error sanitizer
 * Removes sensitive information from errors in production
 */
const sanitizeError = (err, req, res, next) => {
    if (config.server.env === 'production') {
        // Remove stack traces and sensitive info in production
        delete err.stack;

        // Generic message for 500 errors in production
        if (err.statusCode >= 500) {
            err.message = 'Internal Server Error';
        }
    }
    next(err);
};

/**
 * Error logging middleware
 * Logs errors to external service in production
 */
const logError = (err, req, res, next) => {
    const errorLog = {
        timestamp: new Date().toISOString(),
        level: 'error',
        message: err.message,
        statusCode: err.statusCode || 500,
        code: err.code || 'UNKNOWN_ERROR',
        url: req.originalUrl,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id,
        stack: err.stack
    };

    // In production, send to logging service (e.g., Winston, Sentry, etc.)
    if (config.server.env === 'production') {
        // Example: logger.error(errorLog);
        // Example: Sentry.captureException(err);
    } else {
        console.error('Error Log:', errorLog);
    }

    next(err);
};

module.exports = {
    errorHandler,
    asyncHandler,
    notFound,
    AppError,
    handleValidationErrors,
    handleCorsError,
    handleDatabaseError,
    handleTimeout,
    handleSecurityError,
    sanitizeError,
    logError
};
