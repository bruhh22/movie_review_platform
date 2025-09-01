const jwt = require('jsonwebtoken');
const { User } = require('../models/User');
const config = require('../config/config');
const { ipKeyGenerator } = require('express-rate-limit');


/**
 * Middleware to authenticate users using JWT tokens
 * Verifies the token and attaches user information to req.user
 * 
 * Usage:
 * - Add to protected routes: router.get('/protected', auth, controller)
 * - Access user info in controllers: req.user.id, req.user.role, etc.
 */
const auth = async (req, res, next) => {
    try {
        // Get token from header
        const authHeader = req.header('Authorization');

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.'
            });
        }

        // Check if token starts with 'Bearer '
        if (!authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Invalid token format. Use: Bearer <token>'
            });
        }

        // Extract token (remove 'Bearer ' prefix)
        const token = authHeader.substring(7);

        if (!token || token.trim() === '') {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.'
            });
        }

        // Verify JWT token
        let decoded;
        try {
            decoded = jwt.verify(token, config.jwt.secret);
        } catch (jwtError) {
            if (jwtError.name === 'TokenExpiredError') {
                return res.status(401).json({
                    success: false,
                    message: 'Access denied. Token has expired.',
                    code: 'TOKEN_EXPIRED'
                });
            } else if (jwtError.name === 'JsonWebTokenError') {
                return res.status(401).json({
                    success: false,
                    message: 'Access denied. Invalid token.',
                    code: 'INVALID_TOKEN'
                });
            } else {
                return res.status(401).json({
                    success: false,
                    message: 'Access denied. Token verification failed.',
                    code: 'TOKEN_VERIFICATION_FAILED'
                });
            }
        }

        // Find user by ID from token
        const user = await User.findById(decoded.id).select('-password');

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. User not found.',
                code: 'USER_NOT_FOUND'
            });
        }

        // Check if user account is active
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Account has been deactivated.',
                code: 'ACCOUNT_DEACTIVATED'
            });
        }

        // Attach user information to request object
        req.user = {
            id: user._id.toString(),
            username: user.username,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            joinDate: user.joinDate,
            profilePicture: user.profilePicture
        };

        // Continue to next middleware/controller
        next();

    } catch (error) {
        console.error('Auth middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during authentication',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Optional authentication middleware
 * Adds user info if token is provided, but doesn't require it
 * Useful for endpoints that can work with or without authentication
 */
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization');

        // If no token provided, continue without user info
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            req.user = null;
            return next();
        }

        const token = authHeader.substring(7);

        if (!token || token.trim() === '') {
            req.user = null;
            return next();
        }

        try {
            // Verify token
            const decoded = jwt.verify(token, config.jwt.secret);

            // Find user
            const user = await User.findById(decoded.id).select('-password');

            if (user && user.isActive) {
                req.user = {
                    id: user._id.toString(),
                    username: user.username,
                    email: user.email,
                    role: user.role,
                    isActive: user.isActive,
                    joinDate: user.joinDate,
                    profilePicture: user.profilePicture
                };
            } else {
                req.user = null;
            }
        } catch (jwtError) {
            // Invalid token, but that's okay for optional auth
            req.user = null;
        }

        next();

    } catch (error) {
        console.error('Optional auth middleware error:', error);
        req.user = null;
        next(); // Continue even if there's an error
    }
};

/**
 * Middleware to check if user has admin privileges
 * Must be used AFTER auth middleware
 * 
 * Usage: router.post('/admin-only', auth, requireAdmin, controller)
 */
const requireAdmin = (req, res, next) => {
    try {
        // Check if user is authenticated (should be set by auth middleware)
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Authentication required.',
                code: 'AUTHENTICATION_REQUIRED'
            });
        }

        // Check if user has admin role
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.',
                code: 'ADMIN_REQUIRED'
            });
        }

        // User is admin, continue
        next();

    } catch (error) {
        console.error('Admin middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during authorization check',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Middleware to check resource ownership
 * Ensures user can only access/modify their own resources
 * 
 * @param {string} resourceIdParam - The parameter name containing the resource owner ID (default: 'id')
 * @param {boolean} allowAdmin - Whether to allow admin access (default: true)
 * 
 * Usage: router.put('/users/:id', auth, requireOwnership('id'), controller)
 */
const requireOwnership = (resourceIdParam = 'id', allowAdmin = true) => {
    return (req, res, next) => {
        try {
            // Check if user is authenticated
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Access denied. Authentication required.',
                    code: 'AUTHENTICATION_REQUIRED'
                });
            }

            // Get resource owner ID from params
            const resourceOwnerId = req.params[resourceIdParam];

            if (!resourceOwnerId) {
                return res.status(400).json({
                    success: false,
                    message: 'Resource identifier not provided.',
                    code: 'RESOURCE_ID_MISSING'
                });
            }

            // Check if user owns the resource or is admin
            const isOwner = req.user.id === resourceOwnerId;
            const isAdmin = allowAdmin && req.user.role === 'admin';

            if (!isOwner && !isAdmin) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You can only access your own resources.',
                    code: 'OWNERSHIP_REQUIRED'
                });
            }

            // User owns resource or is admin, continue
            next();

        } catch (error) {
            console.error('Ownership middleware error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during ownership check',
                error: config.server.env === 'development' ? error.message : undefined
            });
        }
    };
};

/**
 * Middleware to refresh JWT token if it's close to expiring
 * Adds new token to response headers if refresh is needed
 */
const refreshToken = async (req, res, next) => {
    try {
        if (!req.user) {
            return next(); // No user, skip refresh
        }

        const authHeader = req.header('Authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return next();
        }

        const token = authHeader.substring(7);
        const decoded = jwt.decode(token);

        if (!decoded || !decoded.exp) {
            return next();
        }

        // Check if token expires within next hour
        const now = Math.floor(Date.now() / 1000);
        const timeUntilExpiry = decoded.exp - now;
        const oneHour = 60 * 60; // 1 hour in seconds

        if (timeUntilExpiry <= oneHour && timeUntilExpiry > 0) {
            // Generate new token
            const user = await User.findById(req.user.id);
            if (user && user.isActive) {
                const newToken = user.generateAuthToken();

                // Add new token to response headers
                res.set('X-New-Token', newToken);
                res.set('X-Token-Refreshed', 'true');
            }
        }

        next();

    } catch (error) {
        console.error('Token refresh middleware error:', error);
        // Don't fail the request if token refresh fails
        next();
    }
};

/**
 * Rate limiting middleware for authentication attempts
 * Prevents brute force attacks on login endpoints
 */
const authRateLimit = require('express-rate-limit')({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 requests per windowMs for auth endpoints
    message: {
        success: false,
        message: 'Too many authentication attempts. Please try again later.',
        code: 'AUTH_RATE_LIMIT'
    },
    standardHeaders: true,
    legacyHeaders: false,
    // Skip rate limiting for successful requests
    skipSuccessfulRequests: true,
    // Custom key generator (could be enhanced to use user ID + IP)
    // keyGenerator: (req) => {
    //     return req.ip;
    // }
    keyGenerator: ipKeyGenerator // ✅ Proper fix
});

/**
 * Middleware to log authentication events
 * Useful for security monitoring and audit logs
 */
const logAuthEvents = (req, res, next) => {
    const originalSend = res.send;

    res.send = function (data) {
        // Log authentication events
        if (req.route && (req.route.path.includes('login') || req.route.path.includes('register'))) {
            const logData = {
                timestamp: new Date().toISOString(),
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                endpoint: req.originalUrl,
                method: req.method,
                success: res.statusCode < 400
            };

            if (req.body && req.body.email) {
                logData.email = req.body.email;
            }

            if (req.user) {
                logData.userId = req.user.id;
                logData.username = req.user.username;
            }

            // In production, you might want to send this to a logging service
            console.log('Auth Event:', JSON.stringify(logData));
        }

        originalSend.call(this, data);
    };

    next();
};

module.exports = {
    auth,
    optionalAuth,
    requireAdmin,
    requireOwnership,
    refreshToken,
    authRateLimit,
    logAuthEvents
};
