const Joi = require('joi');
const { body, param, query, validationResult } = require('express-validator');

// Custom validation messages
const messages = {
    'string.base': '{#label} must be a string',
    'string.empty': '{#label} cannot be empty',
    'string.min': '{#label} must be at least {#limit} characters long',
    'string.max': '{#label} cannot exceed {#limit} characters',
    'string.email': '{#label} must be a valid email address',
    'string.pattern.base': '{#label} format is invalid',
    'number.base': '{#label} must be a number',
    'number.integer': '{#label} must be an integer',
    'number.min': '{#label} must be at least {#limit}',
    'number.max': '{#label} cannot exceed {#limit}',
    'array.base': '{#label} must be an array',
    'array.min': '{#label} must contain at least {#limit} items',
    'array.max': '{#label} cannot contain more than {#limit} items',
    'date.base': '{#label} must be a valid date',
    'boolean.base': '{#label} must be a boolean',
    'any.required': '{#label} is required',
    'any.only': '{#label} must be one of: {#valids}'
};

// Common validation patterns
const patterns = {
    password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{6,}$/,
    username: /^[a-zA-Z0-9_]{3,30}$/,
    mongoId: /^[0-9a-fA-F]{24}$/,
    year: /^\d{4}$/,
    rating: /^[1-5]$/,
    url: /^https?:\/\/.+/,
    slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/
};

// Valid genres for movies
const validGenres = [
    'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
    'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
    'History', 'Horror', 'Music', 'Mystery', 'Romance',
    'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
];

// Valid watch statuses for watchlist
const validWatchStatuses = [
    'want_to_watch', 'watching', 'watched', 'on_hold', 'dropped'
];

// Valid priority levels
const validPriorities = ['low', 'medium', 'high'];

// Valid user roles
const validRoles = ['user', 'admin', 'moderator'];

// Valid sort fields for different entities
const validSortFields = {
    movies: ['title', 'releaseYear', 'averageRating', 'createdAt', 'totalRatings'],
    reviews: ['createdAt', 'rating', 'helpful'],
    users: ['username', 'joinDate', 'totalReviews']
};

// =============================================================================
// JOI VALIDATION SCHEMAS
// =============================================================================

/**
 * User registration validation schema
 */
const userRegistrationSchema = Joi.object({
    username: Joi.string()
        .min(3)
        .max(30)
        .pattern(patterns.username)
        .required()
        .messages({
            'string.pattern.base': 'Username can only contain letters, numbers, and underscores'
        }),

    email: Joi.string()
        .email({ minDomainSegments: 2, tlds: { allow: ['com', 'net', 'org', 'edu', 'gov', 'co', 'io'] } })
        .required()
        .messages({
            'string.email': 'Please provide a valid email address'
        }),

    password: Joi.string()
        .min(6)
        .max(128)
        .pattern(patterns.password)
        .required()
        .messages({
            'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, and one number'
        }),

    bio: Joi.string()
        .max(500)
        .optional()
        .allow(''),

    favoriteGenres: Joi.array()
        .items(Joi.string().valid(...validGenres))
        .max(10)
        .optional()
}).options({ stripUnknown: true, messages });

/**
 * User login validation schema
 */
const userLoginSchema = Joi.object({
    email: Joi.string()
        .email()
        .required(),

    password: Joi.string()
        .required()
}).options({ stripUnknown: true, messages });

/**
 * User profile update validation schema
 */
const userUpdateSchema = Joi.object({
    username: Joi.string()
        .min(3)
        .max(30)
        .pattern(patterns.username)
        .optional()
        .messages({
            'string.pattern.base': 'Username can only contain letters, numbers, and underscores'
        }),

    email: Joi.string()
        .email()
        .optional(),

    password: Joi.string()
        .min(6)
        .max(128)
        .pattern(patterns.password)
        .optional()
        .messages({
            'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, and one number'
        }),

    bio: Joi.string()
        .max(500)
        .optional()
        .allow(''),

    favoriteGenres: Joi.array()
        .items(Joi.string().valid(...validGenres))
        .max(10)
        .optional(),

    profilePicture: Joi.string()
        .uri()
        .optional()
        .allow('')
}).options({ stripUnknown: true, messages });

/**
 * Movie creation validation schema
 */
const movieCreationSchema = Joi.object({
    title: Joi.string()
        .min(1)
        .max(200)
        .required(),

    genre: Joi.array()
        .items(Joi.string().valid(...validGenres))
        .min(1)
        .max(5)
        .required(),

    releaseYear: Joi.number()
        .integer()
        .min(1900)
        .max(new Date().getFullYear() + 5)
        .required(),

    director: Joi.string()
        .min(1)
        .max(100)
        .required(),

    cast: Joi.array()
        .items(
            Joi.object({
                name: Joi.string().min(1).max(100).required(),
                character: Joi.string().max(100).optional().allow('')
            })
        )
        .min(1)
        .max(50)
        .required(),

    synopsis: Joi.string()
        .min(10)
        .max(2000)
        .required(),

    posterUrl: Joi.string()
        .uri()
        .optional()
        .allow(''),

    duration: Joi.number()
        .integer()
        .min(1)
        .max(600)
        .optional(),

    language: Joi.string()
        .max(50)
        .optional()
        .allow(''),

    country: Joi.string()
        .max(50)
        .optional()
        .allow('')
}).options({ stripUnknown: true, messages });

/**
 * Movie update validation schema (all fields optional)
 */
const movieUpdateSchema = Joi.object({
    title: Joi.string()
        .min(1)
        .max(200)
        .optional(),

    genre: Joi.array()
        .items(Joi.string().valid(...validGenres))
        .min(1)
        .max(5)
        .optional(),

    releaseYear: Joi.number()
        .integer()
        .min(1900)
        .max(new Date().getFullYear() + 5)
        .optional(),

    director: Joi.string()
        .min(1)
        .max(100)
        .optional(),

    cast: Joi.array()
        .items(
            Joi.object({
                name: Joi.string().min(1).max(100).required(),
                character: Joi.string().max(100).optional().allow('')
            })
        )
        .min(1)
        .max(50)
        .optional(),

    synopsis: Joi.string()
        .min(10)
        .max(2000)
        .optional(),

    posterUrl: Joi.string()
        .uri()
        .optional()
        .allow(''),

    duration: Joi.number()
        .integer()
        .min(1)
        .max(600)
        .optional(),

    language: Joi.string()
        .max(50)
        .optional()
        .allow(''),

    country: Joi.string()
        .max(50)
        .optional()
        .allow('')
}).options({ stripUnknown: true, messages });

/**
 * Review creation validation schema
 */
const reviewCreationSchema = Joi.object({
    rating: Joi.number()
        .integer()
        .min(1)
        .max(5)
        .required(),

    reviewText: Joi.string()
        .min(10)
        .max(2000)
        .required(),

    spoilerAlert: Joi.boolean()
        .optional()
        .default(false)
}).options({ stripUnknown: true, messages });

/**
 * Review update validation schema
 */
const reviewUpdateSchema = Joi.object({
    rating: Joi.number()
        .integer()
        .min(1)
        .max(5)
        .optional(),

    reviewText: Joi.string()
        .min(10)
        .max(2000)
        .optional(),

    spoilerAlert: Joi.boolean()
        .optional()
}).options({ stripUnknown: true, messages });

/**
 * Watchlist entry validation schema
 */
const watchlistEntrySchema = Joi.object({
    movieId: Joi.string()
        .pattern(patterns.mongoId)
        .required()
        .messages({
            'string.pattern.base': 'Invalid movie ID format'
        }),

    priority: Joi.string()
        .valid(...validPriorities)
        .optional()
        .default('medium'),

    personalNotes: Joi.string()
        .max(500)
        .optional()
        .allow(''),

    remindMe: Joi.boolean()
        .optional()
        .default(false),

    reminderDate: Joi.date()
        .optional()
        .when('remindMe', {
            is: true,
            then: Joi.date().greater('now').required(),
            otherwise: Joi.optional()
        })
}).options({ stripUnknown: true, messages });

/**
 * Watchlist update validation schema
 */
const watchlistUpdateSchema = Joi.object({
    watchStatus: Joi.string()
        .valid(...validWatchStatuses)
        .optional(),

    priority: Joi.string()
        .valid(...validPriorities)
        .optional(),

    personalNotes: Joi.string()
        .max(500)
        .optional()
        .allow(''),

    personalRating: Joi.number()
        .integer()
        .min(1)
        .max(5)
        .optional(),

    remindMe: Joi.boolean()
        .optional(),

    reminderDate: Joi.date()
        .optional(),

    dateWatched: Joi.date()
        .optional()
        .when('watchStatus', {
            is: 'watched',
            then: Joi.date().max('now').optional(),
            otherwise: Joi.optional()
        })
}).options({ stripUnknown: true, messages });

/**
 * Password reset validation schema
 */
const passwordResetSchema = Joi.object({
    email: Joi.string()
        .email()
        .required()
}).options({ stripUnknown: true, messages });

/**
 * New password validation schema
 */
const newPasswordSchema = Joi.object({
    token: Joi.string()
        .required(),

    newPassword: Joi.string()
        .min(6)
        .max(128)
        .pattern(patterns.password)
        .required()
        .messages({
            'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, and one number'
        }),

    confirmPassword: Joi.string()
        .valid(Joi.ref('newPassword'))
        .required()
        .messages({
            'any.only': 'Confirm password must match new password'
        })
}).options({ stripUnknown: true, messages });

// =============================================================================
// EXPRESS-VALIDATOR CHAINS
// =============================================================================

/**
 * Express-validator chains for user registration
 */
const validateUserRegistration = [
    body('username')
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(patterns.username)
        .withMessage('Username can only contain letters, numbers, and underscores'),

    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),

    body('password')
        .isLength({ min: 6, max: 128 })
        .withMessage('Password must be between 6 and 128 characters')
        .matches(patterns.password)
        .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),

    body('bio')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Bio cannot exceed 500 characters'),

    body('favoriteGenres')
        .optional()
        .isArray({ max: 10 })
        .withMessage('Favorite genres must be an array with maximum 10 items')
        .custom((genres) => {
            if (genres && genres.length > 0) {
                for (const genre of genres) {
                    if (!validGenres.includes(genre)) {
                        throw new Error(`Invalid genre: ${genre}`);
                    }
                }
            }
            return true;
        })
];

/**
 * Express-validator chains for movie creation
 */
const validateMovieCreation = [
    body('title')
        .trim()
        .isLength({ min: 1, max: 200 })
        .withMessage('Title must be between 1 and 200 characters'),

    body('genre')
        .isArray({ min: 1, max: 5 })
        .withMessage('At least one genre is required, maximum 5 allowed')
        .custom((genres) => {
            for (const genre of genres) {
                if (!validGenres.includes(genre)) {
                    throw new Error(`Invalid genre: ${genre}`);
                }
            }
            return true;
        }),

    body('releaseYear')
        .isInt({ min: 1900, max: new Date().getFullYear() + 5 })
        .withMessage('Release year must be between 1900 and 5 years in the future'),

    body('director')
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Director name must be between 1 and 100 characters'),

    body('cast')
        .isArray({ min: 1, max: 50 })
        .withMessage('At least one cast member is required, maximum 50 allowed'),

    body('cast.*.name')
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Cast member name must be between 1 and 100 characters'),

    body('synopsis')
        .trim()
        .isLength({ min: 10, max: 2000 })
        .withMessage('Synopsis must be between 10 and 2000 characters'),

    body('posterUrl')
        .optional()
        .isURL()
        .withMessage('Poster URL must be a valid URL'),

    body('duration')
        .optional()
        .isInt({ min: 1, max: 600 })
        .withMessage('Duration must be between 1 and 600 minutes')
];

/**
 * Express-validator chains for review creation
 */
const validateReviewCreation = [
    body('rating')
        .isInt({ min: 1, max: 5 })
        .withMessage('Rating must be between 1 and 5'),

    body('reviewText')
        .trim()
        .isLength({ min: 10, max: 2000 })
        .withMessage('Review text must be between 10 and 2000 characters'),

    body('spoilerAlert')
        .optional()
        .isBoolean()
        .withMessage('Spoiler alert must be a boolean value')
];

/**
 * Common parameter validations
 */
const validateMongoId = (paramName = 'id') => [
    param(paramName)
        .matches(patterns.mongoId)
        .withMessage(`Invalid ${paramName} format`)
];

/**
 * Common query parameter validations
 */
const validatePagination = [
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),

    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100')
];

const validateSorting = (entity) => [
    query('sortBy')
        .optional()
        .isIn(validSortFields[entity] || [])
        .withMessage(`Invalid sort field. Valid options: ${(validSortFields[entity] || []).join(', ')}`),

    query('sortOrder')
        .optional()
        .isIn(['asc', 'desc'])
        .withMessage('Sort order must be asc or desc')
];

// =============================================================================
// CUSTOM VALIDATION FUNCTIONS
// =============================================================================

/**
 * Validate data using Joi schema
 * @param {Object} data - Data to validate
 * @param {Object} schema - Joi schema
 * @returns {Object} Validation result
 */
const validateWithJoi = (data, schema) => {
    const { error, value } = schema.validate(data, { abortEarly: false });

    if (error) {
        const errors = error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context.value
        }));

        return { isValid: false, errors, data: null };
    }

    return { isValid: true, errors: [], data: value };
};

/**
 * Validate express-validator results
 * @param {Object} req - Express request object
 * @returns {Object} Validation result
 */
const validateExpressValidator = (req) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const formattedErrors = errors.array().map(error => ({
            field: error.path || error.param,
            message: error.msg,
            value: error.value,
            location: error.location
        }));

        return { isValid: false, errors: formattedErrors };
    }

    return { isValid: true, errors: [] };
};

/**
 * Custom email validation
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid
 */
const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

/**
 * Custom password strength validation
 * @param {string} password - Password to validate
 * @returns {Object} Validation result with strength score
 */
const validatePasswordStrength = (password) => {
    const checks = {
        length: password.length >= 8,
        lowercase: /[a-z]/.test(password),
        uppercase: /[A-Z]/.test(password),
        numbers: /\d/.test(password),
        symbols: /[!@#$%^&*(),.?":{}|<>]/.test(password)
    };

    const score = Object.values(checks).filter(Boolean).length;

    let strength;
    if (score < 2) strength = 'very-weak';
    else if (score < 3) strength = 'weak';
    else if (score < 4) strength = 'moderate';
    else if (score < 5) strength = 'strong';
    else strength = 'very-strong';

    return {
        isValid: score >= 3, // Require at least moderate strength
        strength,
        score,
        checks,
        suggestions: []
            .concat(!checks.length ? ['Password should be at least 8 characters long'] : [])
            .concat(!checks.lowercase ? ['Add lowercase letters'] : [])
            .concat(!checks.uppercase ? ['Add uppercase letters'] : [])
            .concat(!checks.numbers ? ['Add numbers'] : [])
            .concat(!checks.symbols ? ['Add special characters'] : [])
    };
};

/**
 * Validate file upload
 * @param {Object} file - Uploaded file object
 * @param {Object} options - Validation options
 * @returns {Object} Validation result
 */
const validateFileUpload = (file, options = {}) => {
    const {
        allowedTypes = ['image/jpeg', 'image/png', 'image/gif'],
        maxSize = 5 * 1024 * 1024, // 5MB
        allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif']
    } = options;

    if (!file) {
        return { isValid: false, error: 'No file provided' };
    }

    // Check file type
    if (!allowedTypes.includes(file.mimetype)) {
        return {
            isValid: false,
            error: `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`
        };
    }

    // Check file size
    if (file.size > maxSize) {
        return {
            isValid: false,
            error: `File too large. Maximum size: ${Math.round(maxSize / (1024 * 1024))}MB`
        };
    }

    // Check file extension
    const fileExtension = require('path').extname(file.originalname).toLowerCase();
    if (!allowedExtensions.includes(fileExtension)) {
        return {
            isValid: false,
            error: `Invalid file extension. Allowed extensions: ${allowedExtensions.join(', ')}`
        };
    }

    return { isValid: true, error: null };
};

/**
 * Sanitize user input to prevent XSS
 * @param {string} input - Input to sanitize
 * @returns {string} Sanitized input
 */
const sanitizeInput = (input) => {
    if (typeof input !== 'string') return input;

    return input
        .replace(/[<>]/g, '') // Remove < and >
        .replace(/javascript:/gi, '') // Remove javascript: protocol
        .replace(/on\w+=/gi, '') // Remove event handlers
        .trim();
};

/**
 * Validate and sanitize search query
 * @param {string} query - Search query
 * @returns {Object} Validation result
 */
const validateSearchQuery = (query) => {
    if (!query || typeof query !== 'string') {
        return { isValid: false, error: 'Search query is required' };
    }

    const sanitized = sanitizeInput(query);

    if (sanitized.length < 1) {
        return { isValid: false, error: 'Search query must be at least 1 character' };
    }

    if (sanitized.length > 100) {
        return { isValid: false, error: 'Search query cannot exceed 100 characters' };
    }

    return { isValid: true, sanitizedQuery: sanitized };
};

module.exports = {
    // Joi schemas
    userRegistrationSchema,
    userLoginSchema,
    userUpdateSchema,
    movieCreationSchema,
    movieUpdateSchema,
    reviewCreationSchema,
    reviewUpdateSchema,
    watchlistEntrySchema,
    watchlistUpdateSchema,
    passwordResetSchema,
    newPasswordSchema,

    // Express-validator chains
    validateUserRegistration,
    validateMovieCreation,
    validateReviewCreation,
    validateMongoId,
    validatePagination,
    validateSorting,

    // Custom validation functions
    validateWithJoi,
    validateExpressValidator,
    isValidEmail,
    validatePasswordStrength,
    validateFileUpload,
    sanitizeInput,
    validateSearchQuery,

    // Constants
    validGenres,
    validWatchStatuses,
    validPriorities,
    validRoles,
    validSortFields,
    patterns
};
