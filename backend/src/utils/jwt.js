const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/config');

/**
 * Generate JWT access token for user authentication
 * @param {string} userId - User ID
 * @param {string} userEmail - User email
 * @param {string} userRole - User role (user/admin)
 * @param {Object} additionalPayload - Additional payload data
 * @returns {string} JWT token
 */
const generateAccessToken = (userId, userEmail, userRole = 'user', additionalPayload = {}) => {
    try {
        const payload = {
            id: userId,
            email: userEmail,
            role: userRole,
            type: 'access',
            ...additionalPayload
        };

        const options = {
            expiresIn: config.jwt.expiresIn,
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithm: 'HS256'
        };

        return jwt.sign(payload, config.jwt.secret, options);

    } catch (error) {
        console.error('Error generating access token:', error);
        throw new Error('Token generation failed');
    }
};

/**
 * Generate JWT refresh token for token renewal
 * @param {string} userId - User ID
 * @param {string} tokenId - Unique token identifier
 * @returns {string} Refresh token
 */
const generateRefreshToken = (userId, tokenId = null) => {
    try {
        const jti = tokenId || crypto.randomUUID();

        const payload = {
            id: userId,
            type: 'refresh',
            jti // JWT ID for token revocation
        };

        const options = {
            expiresIn: config.jwt.refreshExpiresIn,
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithm: 'HS256'
        };

        return jwt.sign(payload, config.jwt.refreshSecret, options);

    } catch (error) {
        console.error('Error generating refresh token:', error);
        throw new Error('Refresh token generation failed');
    }
};

/**
 * Verify JWT access token
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token payload
 */
const verifyAccessToken = (token) => {
    try {
        const options = {
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithms: ['HS256']
        };

        const decoded = jwt.verify(token, config.jwt.secret, options);

        // Check token type
        if (decoded.type !== 'access') {
            throw new Error('Invalid token type');
        }

        return decoded;

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new Error('Token has expired');
        } else if (error.name === 'JsonWebTokenError') {
            throw new Error('Invalid token');
        } else if (error.name === 'NotBeforeError') {
            throw new Error('Token not active yet');
        } else {
            throw new Error(`Token verification failed: ${error.message}`);
        }
    }
};

/**
 * Verify JWT refresh token
 * @param {string} refreshToken - Refresh token to verify
 * @returns {Object} Decoded token payload
 */
const verifyRefreshToken = (refreshToken) => {
    try {
        const options = {
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithms: ['HS256']
        };

        const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret, options);

        // Check token type
        if (decoded.type !== 'refresh') {
            throw new Error('Invalid refresh token type');
        }

        return decoded;

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new Error('Refresh token has expired');
        } else if (error.name === 'JsonWebTokenError') {
            throw new Error('Invalid refresh token');
        } else {
            throw new Error(`Refresh token verification failed: ${error.message}`);
        }
    }
};

/**
 * Decode JWT token without verification (for debugging/logging)
 * @param {string} token - JWT token to decode
 * @returns {Object} Decoded token payload
 */
const decodeToken = (token) => {
    try {
        return jwt.decode(token, { complete: true });
    } catch (error) {
        console.error('Error decoding token:', error);
        return null;
    }
};

/**
 * Check if token is expired without verification
 * @param {string} token - JWT token to check
 * @returns {boolean} True if token is expired
 */
const isTokenExpired = (token) => {
    try {
        const decoded = jwt.decode(token);
        if (!decoded || !decoded.exp) {
            return true;
        }

        const currentTime = Math.floor(Date.now() / 1000);
        return decoded.exp < currentTime;

    } catch (error) {
        return true;
    }
};

/**
 * Get token expiration time in seconds
 * @param {string} token - JWT token
 * @returns {number|null} Expiration time or null if invalid
 */
const getTokenExpirationTime = (token) => {
    try {
        const decoded = jwt.decode(token);
        return decoded?.exp || null;
    } catch (error) {
        return null;
    }
};

/**
 * Get remaining time until token expires (in seconds)
 * @param {string} token - JWT token
 * @returns {number} Remaining time in seconds (negative if expired)
 */
const getTokenRemainingTime = (token) => {
    try {
        const decoded = jwt.decode(token);
        if (!decoded || !decoded.exp) {
            return -1;
        }

        const currentTime = Math.floor(Date.now() / 1000);
        return decoded.exp - currentTime;

    } catch (error) {
        return -1;
    }
};

/**
 * Extract user ID from token without verification
 * @param {string} token - JWT token
 * @returns {string|null} User ID or null if invalid
 */
const extractUserIdFromToken = (token) => {
    try {
        const decoded = jwt.decode(token);
        return decoded?.id || null;
    } catch (error) {
        return null;
    }
};

/**
 * Generate password reset token
 * @param {string} userId - User ID
 * @param {string} userEmail - User email
 * @returns {string} Password reset token
 */
const generatePasswordResetToken = (userId, userEmail) => {
    try {
        const payload = {
            id: userId,
            email: userEmail,
            type: 'password_reset',
            nonce: crypto.randomBytes(16).toString('hex') // Prevent replay attacks
        };

        const options = {
            expiresIn: '1h', // Password reset tokens expire in 1 hour
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithm: 'HS256'
        };

        return jwt.sign(payload, config.jwt.secret, options);

    } catch (error) {
        console.error('Error generating password reset token:', error);
        throw new Error('Password reset token generation failed');
    }
};

/**
 * Verify password reset token
 * @param {string} token - Password reset token
 * @returns {Object} Decoded token payload
 */
const verifyPasswordResetToken = (token) => {
    try {
        const decoded = jwt.verify(token, config.jwt.secret);

        if (decoded.type !== 'password_reset') {
            throw new Error('Invalid password reset token type');
        }

        return decoded;

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new Error('Password reset token has expired');
        } else if (error.name === 'JsonWebTokenError') {
            throw new Error('Invalid password reset token');
        } else {
            throw new Error(`Password reset token verification failed: ${error.message}`);
        }
    }
};

/**
 * Generate email verification token
 * @param {string} userId - User ID
 * @param {string} userEmail - User email
 * @returns {string} Email verification token
 */
const generateEmailVerificationToken = (userId, userEmail) => {
    try {
        const payload = {
            id: userId,
            email: userEmail,
            type: 'email_verification',
            nonce: crypto.randomBytes(16).toString('hex')
        };

        const options = {
            expiresIn: '24h', // Email verification tokens expire in 24 hours
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithm: 'HS256'
        };

        return jwt.sign(payload, config.jwt.secret, options);

    } catch (error) {
        console.error('Error generating email verification token:', error);
        throw new Error('Email verification token generation failed');
    }
};

/**
 * Verify email verification token
 * @param {string} token - Email verification token
 * @returns {Object} Decoded token payload
 */
const verifyEmailVerificationToken = (token) => {
    try {
        const decoded = jwt.verify(token, config.jwt.secret);

        if (decoded.type !== 'email_verification') {
            throw new Error('Invalid email verification token type');
        }

        return decoded;

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new Error('Email verification token has expired');
        } else if (error.name === 'JsonWebTokenError') {
            throw new Error('Invalid email verification token');
        } else {
            throw new Error(`Email verification token verification failed: ${error.message}`);
        }
    }
};

/**
 * Generate API key token for third-party integrations
 * @param {string} userId - User ID
 * @param {Array} permissions - API permissions
 * @param {string} expiresIn - Expiration time (e.g., '30d')
 * @returns {string} API key token
 */
const generateApiKeyToken = (userId, permissions = [], expiresIn = '365d') => {
    try {
        const payload = {
            id: userId,
            type: 'api_key',
            permissions,
            keyId: crypto.randomUUID()
        };

        const options = {
            expiresIn,
            issuer: config.jwt.issuer,
            audience: config.jwt.audience,
            algorithm: 'HS256'
        };

        return jwt.sign(payload, config.jwt.secret, options);

    } catch (error) {
        console.error('Error generating API key token:', error);
        throw new Error('API key token generation failed');
    }
};

/**
 * Verify API key token
 * @param {string} token - API key token
 * @returns {Object} Decoded token payload
 */
const verifyApiKeyToken = (token) => {
    try {
        const decoded = jwt.verify(token, config.jwt.secret);

        if (decoded.type !== 'api_key') {
            throw new Error('Invalid API key token type');
        }

        return decoded;

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new Error('API key token has expired');
        } else if (error.name === 'JsonWebTokenError') {
            throw new Error('Invalid API key token');
        } else {
            throw new Error(`API key token verification failed: ${error.message}`);
        }
    }
};

/**
 * Generate secure random token (for CSRF, state, etc.)
 * @param {number} length - Token length in bytes (default: 32)
 * @returns {string} Secure random token
 */
const generateSecureToken = (length = 32) => {
    return crypto.randomBytes(length).toString('hex');
};

/**
 * Hash token for database storage
 * @param {string} token - Token to hash
 * @returns {string} Hashed token
 */
const hashToken = (token) => {
    return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Token management utilities
 */
const TokenManager = {
    // Store for revoked tokens (in production, use Redis or database)
    revokedTokens: new Set(),

    /**
     * Revoke a token by its JTI (JWT ID)
     * @param {string} jti - JWT ID to revoke
     */
    revokeToken(jti) {
        this.revokedTokens.add(jti);
    },

    /**
     * Check if a token is revoked
     * @param {string} jti - JWT ID to check
     * @returns {boolean} True if token is revoked
     */
    isTokenRevoked(jti) {
        return this.revokedTokens.has(jti);
    },

    /**
     * Clear expired revoked tokens (cleanup job)
     */
    clearExpiredRevokedTokens() {
        // In production, implement proper cleanup based on token expiration
        // For now, clear all (not recommended for production)
        this.revokedTokens.clear();
    }
};

module.exports = {
    // Token generation
    generateAccessToken,
    generateRefreshToken,
    generatePasswordResetToken,
    generateEmailVerificationToken,
    generateApiKeyToken,

    // Token verification
    verifyAccessToken,
    verifyRefreshToken,
    verifyPasswordResetToken,
    verifyEmailVerificationToken,
    verifyApiKeyToken,

    // Token utilities
    decodeToken,
    isTokenExpired,
    getTokenExpirationTime,
    getTokenRemainingTime,
    extractUserIdFromToken,

    // Security utilities
    generateSecureToken,
    hashToken,

    // Token management
    TokenManager
};
