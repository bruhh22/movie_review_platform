const express = require('express');
const { body, param, query } = require('express-validator');
const movieController = require('../controllers/movieController');
const auth = require('../middleware/authMiddleware');
const adminAuth = require('../middleware/adminAuth');
const { validateRequest } = require('../middleware/validation');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for movie creation/updates (admin operations)
const adminRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // limit admin to 20 movie operations per window
    message: {
        success: false,
        message: 'Too many admin operations, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// Rate limiting for general movie access
const generalRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // limit each IP to 200 requests per windowMs
    message: {
        success: false,
        message: 'Too many requests, please try again later'
    }
});

// Input validation schemas
const movieValidation = [
    body('title')
        .trim()
        .isLength({ min: 1, max: 200 })
        .withMessage('Title must be between 1 and 200 characters'),

    body('genre')
        .isArray({ min: 1 })
        .withMessage('At least one genre is required')
        .custom((genres) => {
            const validGenres = [
                'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
                'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
                'History', 'Horror', 'Music', 'Mystery', 'Romance',
                'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
            ];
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
        .isArray({ min: 1 })
        .withMessage('At least one cast member is required'),

    body('cast.*.name')
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Cast member name must be between 1 and 100 characters'),

    body('cast.*.character')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Character name cannot exceed 100 characters'),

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
        .withMessage('Duration must be between 1 and 600 minutes'),

    body('language')
        .optional()
        .trim()
        .isLength({ max: 50 })
        .withMessage('Language cannot exceed 50 characters'),

    body('country')
        .optional()
        .trim()
        .isLength({ max: 50 })
        .withMessage('Country cannot exceed 50 characters')
];

const movieUpdateValidation = [
    body('title')
        .optional()
        .trim()
        .isLength({ min: 1, max: 200 })
        .withMessage('Title must be between 1 and 200 characters'),

    body('genre')
        .optional()
        .isArray({ min: 1 })
        .withMessage('At least one genre is required')
        .custom((genres) => {
            const validGenres = [
                'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
                'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
                'History', 'Horror', 'Music', 'Mystery', 'Romance',
                'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
            ];
            for (const genre of genres) {
                if (!validGenres.includes(genre)) {
                    throw new Error(`Invalid genre: ${genre}`);
                }
            }
            return true;
        }),

    body('releaseYear')
        .optional()
        .isInt({ min: 1900, max: new Date().getFullYear() + 5 })
        .withMessage('Release year must be between 1900 and 5 years in the future'),

    body('director')
        .optional()
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Director name must be between 1 and 100 characters'),

    body('cast')
        .optional()
        .isArray({ min: 1 })
        .withMessage('At least one cast member is required'),

    body('synopsis')
        .optional()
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

// Query parameter validation
const movieQueryValidation = [
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),

    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),

    query('genre')
        .optional()
        .custom((value) => {
            const genres = Array.isArray(value) ? value : [value];
            const validGenres = [
                'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
                'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
                'History', 'Horror', 'Music', 'Mystery', 'Romance',
                'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
            ];
            for (const genre of genres) {
                if (!validGenres.includes(genre)) {
                    throw new Error(`Invalid genre: ${genre}`);
                }
            }
            return true;
        }),

    query('releaseYear')
        .optional()
        .custom((value) => {
            // Allow single year or year range (e.g., "2020-2023")
            if (/^\d{4}$/.test(value)) {
                const year = parseInt(value);
                if (year < 1900 || year > new Date().getFullYear() + 5) {
                    throw new Error('Year must be between 1900 and 5 years in the future');
                }
            } else if (/^\d{4}-\d{4}$/.test(value)) {
                const [startYear, endYear] = value.split('-').map(y => parseInt(y));
                if (startYear < 1900 || endYear > new Date().getFullYear() + 5 || startYear > endYear) {
                    throw new Error('Invalid year range');
                }
            } else {
                throw new Error('Invalid year format. Use YYYY or YYYY-YYYY');
            }
            return true;
        }),

    query('minRating')
        .optional()
        .isFloat({ min: 0, max: 5 })
        .withMessage('Minimum rating must be between 0 and 5'),

    query('search')
        .optional()
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Search query must be between 1 and 100 characters'),

    query('sortBy')
        .optional()
        .isIn(['title', 'releaseYear', 'averageRating', 'createdAt'])
        .withMessage('Invalid sort field'),

    query('sortOrder')
        .optional()
        .isIn(['asc', 'desc'])
        .withMessage('Sort order must be asc or desc')
];

// Movie ID parameter validation
const movieIdValidation = [
    param('id')
        .isMongoId()
        .withMessage('Invalid movie ID format')
];

// ===== PUBLIC ROUTES =====

/**
 * @route   GET /api/movies
 * @desc    Get all movies with filtering and pagination
 * @access  Public
 */
router.get('/',
    generalRateLimit,
    movieQueryValidation,
    validateRequest,
    movieController.getMovies
);

/**
 * @route   GET /api/movies/featured
 * @desc    Get featured movies (top-rated, recent, trending)
 * @access  Public
 */
router.get('/featured',
    generalRateLimit,
    [
        query('limit')
            .optional()
            .isInt({ min: 1, max: 20 })
            .withMessage('Limit must be between 1 and 20')
    ],
    validateRequest,
    movieController.getFeaturedMovies
);

/**
 * @route   GET /api/movies/:id
 * @desc    Get specific movie by ID with reviews
 * @access  Public
 */
router.get('/:id',
    generalRateLimit,
    movieIdValidation,
    validateRequest,
    movieController.getMovieById
);

// ===== PROTECTED ROUTES (Admin Only) =====

/**
 * @route   POST /api/movies
 * @desc    Add a new movie
 * @access  Private (Admin only)
 */
router.post('/',
    adminRateLimit,
    auth,
    adminAuth,
    movieValidation,
    validateRequest,
    movieController.addMovie
);

/**
 * @route   PUT /api/movies/:id
 * @desc    Update a movie
 * @access  Private (Admin only)
 */
router.put('/:id',
    adminRateLimit,
    auth,
    adminAuth,
    movieIdValidation,
    movieUpdateValidation,
    validateRequest,
    movieController.updateMovie
);

/**
 * @route   DELETE /api/movies/:id
 * @desc    Delete a movie
 * @access  Private (Admin only)
 */
router.delete('/:id',
    adminRateLimit,
    auth,
    adminAuth,
    movieIdValidation,
    validateRequest,
    movieController.deleteMovie
);

// ===== REVIEW-RELATED ROUTES =====

/**
 * @route   GET /api/movies/:id/reviews
 * @desc    Get reviews for a specific movie
 * @access  Public
 */
router.get('/:id/reviews',
    generalRateLimit,
    movieIdValidation,
    [
        query('page')
            .optional()
            .isInt({ min: 1 })
            .withMessage('Page must be a positive integer'),

        query('limit')
            .optional()
            .isInt({ min: 1, max: 50 })
            .withMessage('Limit must be between 1 and 50'),

        query('sortBy')
            .optional()
            .isIn(['createdAt', 'rating', 'helpful'])
            .withMessage('Invalid sort field'),

        query('sortOrder')
            .optional()
            .isIn(['asc', 'desc'])
            .withMessage('Sort order must be asc or desc'),

        query('rating')
            .optional()
            .isInt({ min: 1, max: 5 })
            .withMessage('Rating must be between 1 and 5'),

        query('spoilerAlert')
            .optional()
            .isIn(['true', 'false', 'all'])
            .withMessage('Spoiler alert filter must be true, false, or all')
    ],
    validateRequest,
    require('../controllers').reviewController.getReviewsForMovie
);

/**
 * @route   POST /api/movies/:id/reviews
 * @desc    Submit a new review for a movie
 * @access  Private
 */
router.post('/:id/reviews',
    auth,
    movieIdValidation,
    [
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
    ],
    validateRequest,
    require('../controllers').reviewController.addReview
);

/**
 * @route   GET /api/movies/:id/reviews/stats
 * @desc    Get review statistics for a movie
 * @access  Public
 */
router.get('/:id/reviews/stats',
    generalRateLimit,
    movieIdValidation,
    validateRequest,
    require('../controllers').reviewController.getReviewStats
);

module.exports = router;
