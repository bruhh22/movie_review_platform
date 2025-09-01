// Authentication middleware
const authMiddleware = require('./authMiddleware');
const { auth, optionalAuth, requireAdmin, requireOwnership, refreshToken } = authMiddleware;

// Error handling middleware
const errorHandler = require('./errorHandler');

// Security middleware
const corsConfig = require('./cors');
const security = require('./security');

// Logging middleware
const logging = require('./logging');

// File upload middleware
const upload = require('./upload');

// Additional middleware for validation (if created separately)
const validation = require('./validation');
const adminAuth = require('./adminAuth');

module.exports = {
    // Authentication & Authorization
    auth,
    optionalAuth,
    requireAdmin,
    requireOwnership,
    refreshToken,
    adminAuth,

    // Error Handling
    errorHandler: errorHandler.errorHandler,
    asyncHandler: errorHandler.asyncHandler,
    notFound: errorHandler.notFound,
    AppError: errorHandler.AppError,
    handleValidationErrors: errorHandler.handleValidationErrors,
    handleCorsError: errorHandler.handleCorsError,
    handleDatabaseError: errorHandler.handleDatabaseError,
    handleTimeout: errorHandler.handleTimeout,
    handleSecurityError: errorHandler.handleSecurityError,
    sanitizeError: errorHandler.sanitizeError,
    logError: errorHandler.logError,

    // CORS
    corsConfig,

    // Security
    helmetConfig: security.helmetConfig,
    generalRateLimit: security.generalRateLimit,
    strictRateLimit: security.strictRateLimit,
    ipWhitelist: security.ipWhitelist,
    requestSizeLimit: security.requestSizeLimit,
    validateApiVersion: security.validateApiVersion,
    maintenanceMode: security.maintenanceMode,

    // Logging
    requestLogger: logging.requestLogger,
    errorLogger: logging.errorLogger,
    successLogger: logging.successLogger,
    detailedLogger: logging.detailedLogger,
    auditLogger: logging.auditLogger,

    // File Upload
    uploadProfilePicture: upload.uploadProfilePicture,
    uploadMoviePoster: upload.uploadMoviePoster,
    uploadMultipleImages: upload.uploadMultipleImages,
    uploadSingleImageMemory: upload.uploadSingleImageMemory,
    uploadDocument: upload.uploadDocument,
    handleUploadError: upload.handleUploadError,
    validateFile: upload.validateFile,
    cleanupFiles: upload.cleanupFiles,
    generateFileUrl: upload.generateFileUrl,
    processImage: upload.processImage,
    extractMetadata: upload.extractMetadata,

    // Validation
    validateRequest: validation.validateRequest,
    validateFileUpload: validation.validateFileUpload
};