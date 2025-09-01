const { validationResult } = require('express-validator');

/**
 * Middleware to handle validation results from express-validator
 * Should be used after validation rules in route definitions
 */
const validateRequest = (req, res, next) => {
    try {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array().map(error => ({
                    field: error.path || error.param,
                    message: error.msg,
                    value: error.value
                }))
            });
        }

        // No validation errors, proceed to next middleware
        next();
    } catch (error) {
        console.error('Validation middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Validation check failed'
        });
    }
};

/**
 * Custom validation middleware for file uploads
 */
const validateFileUpload = (allowedTypes = ['image/jpeg', 'image/png'], maxSize = 5 * 1024 * 1024) => {
    return (req, res, next) => {
        try {
            if (!req.file) {
                return next(); // No file uploaded, continue
            }

            // Check file type
            if (!allowedTypes.includes(req.file.mimetype)) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`
                });
            }

            // Check file size
            if (req.file.size > maxSize) {
                return res.status(400).json({
                    success: false,
                    message: `File too large. Maximum size: ${Math.round(maxSize / (1024 * 1024))}MB`
                });
            }

            next();
        } catch (error) {
            console.error('File validation error:', error);
            res.status(500).json({
                success: false,
                message: 'File validation failed'
            });
        }
    };
};

module.exports = {
    validateRequest,
    validateFileUpload
};