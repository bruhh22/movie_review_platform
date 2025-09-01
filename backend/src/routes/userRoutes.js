const express = require('express');
const { body, param, query } = require('express-validator');
const { userController } = require('../controllers');
const auth = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validation');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for authentication operations
const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // limit each IP to 10 auth attempts per window
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// Rate limiting for profile operations
const profileRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // limit each IP to 50 profile operations per window
    message: {
        success: false,
        message: 'Too many profile operations, please try again later'
    }
});

// Rate limiting for watchlist operations
const watchlistRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 watchlist operations per window
    message: {
        success: false,
        message: 'Too many watchlist operations, please try again later'
    }
});

// Input validation schemas
const registerValidation = [
    body('username')
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),

    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),

    body('password')
        .isLength({ min: 6, max: 128 })
        .withMessage('Password must be between 6 and 128 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),

    body('bio')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Bio cannot exceed 500 characters'),

    body('favoriteGenres')
        .optional()
        .isArray()
        .withMessage('Favorite genres must be an array')
        .custom((genres) => {
            const validGenres = [
                'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
                'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
                'History', 'Horror', 'Music', 'Mystery', 'Romance',
                'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
            ];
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

const loginValidation = [
    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),

    body('password')
        .notEmpty()
        .withMessage('Password is required')
];

const profileUpdateValidation = [
    body('username')
        .optional()
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),

    body('email')
        .optional()
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),

    body('password')
        .optional()
        .isLength({ min: 6, max: 128 })
        .withMessage('Password must be between 6 and 128 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),

    body('bio')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Bio cannot exceed 500 characters'),

    body('favoriteGenres')
        .optional()
        .isArray()
        .withMessage('Favorite genres must be an array')
        .custom((genres) => {
            const validGenres = [
                'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
                'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
                'History', 'Horror', 'Music', 'Mystery', 'Romance',
                'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
            ];
            if (genres && genres.length > 0) {
                for (const genre of genres) {
                    if (!validGenres.includes(genre)) {
                        throw new Error(`Invalid genre: ${genre}`);
                    }
                }
            }
            return true;
        }),

    body('profilePicture')
        .optional()
        .isURL()
        .withMessage('Profile picture must be a valid URL')
];

const watchlistValidation = [
    body('movieId')
        .isMongoId()
        .withMessage('Invalid movie ID format'),

    body('priority')
        .optional()
        .isIn(['low', 'medium', 'high'])
        .withMessage('Priority must be low, medium, or high'),

    body('personalNotes')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Personal notes cannot exceed 500 characters'),

    body('remindMe')
        .optional()
        .isBoolean()
        .withMessage('Remind me must be a boolean value'),

    body('reminderDate')
        .optional()
        .isISO8601()
        .toDate()
        .withMessage('Reminder date must be a valid date')
];

const watchlistUpdateValidation = [
    body('watchStatus')
        .optional()
        .isIn(['want_to_watch', 'watching', 'watched', 'on_hold', 'dropped'])
        .withMessage('Invalid watch status'),

    body('priority')
        .optional()
        .isIn(['low', 'medium', 'high'])
        .withMessage('Priority must be low, medium, or high'),

    body('personalNotes')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Personal notes cannot exceed 500 characters'),

    body('personalRating')
        .optional()
        .isInt({ min: 1, max: 5 })
        .withMessage('Personal rating must be between 1 and 5'),

    body('remindMe')
        .optional()
        .isBoolean()
        .withMessage('Remind me must be a boolean value'),

    body('reminderDate')
        .optional()
        .isISO8601()
        .toDate()
        .withMessage('Reminder date must be a valid date')
];

const followValidation = [
    body('action')
        .isIn(['follow', 'unfollow'])
        .withMessage('Action must be follow or unfollow')
];

// User ID parameter validation
const userIdValidation = [
    param('id')
        .isMongoId()
        .withMessage('Invalid user ID format')
];

const movieIdValidation = [
    param('movieId')
        .isMongoId()
        .withMessage('Invalid movie ID format')
];

// Query parameter validation
const userQueryValidation = [
    query('includeReviews')
        .optional()
        .isIn(['true', 'false'])
        .withMessage('Include reviews must be true or false'),

    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),

    query('limit')
        .optional()
        .isInt({ min: 1, max: 50 })
        .withMessage('Limit must be between 1 and 50')
];

const watchlistQueryValidation = [
    query('status')
        .optional()
        .isIn(['want_to_watch', 'watching', 'watched', 'on_hold', 'dropped'])
        .withMessage('Invalid watch status filter'),

    query('priority')
        .optional()
        .isIn(['low', 'medium', 'high'])
        .withMessage('Invalid priority filter'),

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
        .isIn(['dateAdded', 'priority', 'watchStatus'])
        .withMessage('Invalid sort field'),

    query('sortOrder')
        .optional()
        .isIn(['asc', 'desc'])
        .withMessage('Sort order must be asc or desc')
];

// ===== AUTHENTICATION ROUTES =====

/**
 * @route   POST /api/users/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register',
    authRateLimit,
    registerValidation,
    validateRequest,
    userController.registerUser
);

/**
 * @route   POST /api/users/login
 * @desc    Login user and return JWT token
 * @access  Public
 */
router.post('/login',
    authRateLimit,
    loginValidation,
    validateRequest,
    userController.loginUser
);

/**
 * @route   GET /api/users/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me',
    auth,
    userQueryValidation,
    validateRequest,
    (req, res, next) => {
        req.params.id = req.user.id;
        next();
    },
    userController.getUserProfile
);

/**
 * @route   PUT /api/users/me
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/me',
    profileRateLimit,
    auth,
    profileUpdateValidation,
    validateRequest,
    (req, res, next) => {
        req.params.id = req.user.id;
        next();
    },
    userController.updateUserProfile
);

// ===== USER PROFILE ROUTES =====

/**
 * @route   GET /api/users/:id
 * @desc    Get user profile by ID
 * @access  Public
 */
router.get('/:id',
    profileRateLimit,
    userIdValidation,
    userQueryValidation,
    validateRequest,
    userController.getUserProfile
);

/**
 * @route   PUT /api/users/:id
 * @desc    Update user profile (own profile or admin)
 * @access  Private
 */
router.put('/:id',
    profileRateLimit,
    auth,
    userIdValidation,
    profileUpdateValidation,
    validateRequest,
    userController.updateUserProfile
);

// ===== SOCIAL FEATURES =====

/**
 * @route   POST /api/users/:id/follow
 * @desc    Follow or unfollow a user
 * @access  Private
 */
router.post('/:id/follow',
    auth,
    userIdValidation,
    followValidation,
    validateRequest,
    userController.toggleFollowUser
);

/**
 * @route   GET /api/users/:id/followers
 * @desc    Get user's followers list
 * @access  Public
 */
router.get('/:id/followers',
    userIdValidation,
    [
        query('page')
            .optional()
            .isInt({ min: 1 })
            .withMessage('Page must be a positive integer'),

        query('limit')
            .optional()
            .isInt({ min: 1, max: 100 })
            .withMessage('Limit must be between 1 and 100')
    ],
    validateRequest,
    async (req, res) => {
        try {
            const { User } = require('../models');
            const { id } = req.params;
            const { page = 1, limit = 20 } = req.query;

            const user = await User.findById(id)
                .populate({
                    path: 'followers',
                    select: 'username profilePicture joinDate',
                    options: {
                        skip: (page - 1) * limit,
                        limit: parseInt(limit)
                    }
                });

            if (!user || !user.isActive) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                data: {
                    followers: user.followers,
                    totalFollowers: user.followers.length
                }
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Failed to fetch followers'
            });
        }
    }
);

/**
 * @route   GET /api/users/:id/following
 * @desc    Get user's following list
 * @access  Public
 */
router.get('/:id/following',
    userIdValidation,
    [
        query('page')
            .optional()
            .isInt({ min: 1 })
            .withMessage('Page must be a positive integer'),

        query('limit')
            .optional()
            .isInt({ min: 1, max: 100 })
            .withMessage('Limit must be between 1 and 100')
    ],
    validateRequest,
    async (req, res) => {
        try {
            const { User } = require('../models');
            const { id } = req.params;
            const { page = 1, limit = 20 } = req.query;

            const user = await User.findById(id)
                .populate({
                    path: 'following',
                    select: 'username profilePicture joinDate',
                    options: {
                        skip: (page - 1) * limit,
                        limit: parseInt(limit)
                    }
                });

            if (!user || !user.isActive) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                data: {
                    following: user.following,
                    totalFollowing: user.following.length
                }
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Failed to fetch following list'
            });
        }
    }
);

// ===== WATCHLIST ROUTES =====

/**
 * @route   GET /api/users/:id/watchlist
 * @desc    Get user's watchlist
 * @access  Private (own watchlist) or Public (if user allows)
 */
router.get('/:id/watchlist',
    watchlistRateLimit,
    auth,
    userIdValidation,
    watchlistQueryValidation,
    validateRequest,
    userController.getUserWatchlist
);

/**
 * @route   POST /api/users/:id/watchlist
 * @desc    Add movie to user's watchlist
 * @access  Private (own watchlist only)
 */
router.post('/:id/watchlist',
    watchlistRateLimit,
    auth,
    userIdValidation,
    watchlistValidation,
    validateRequest,
    userController.addToWatchlist
);

/**
 * @route   PUT /api/users/:id/watchlist/:movieId
 * @desc    Update watchlist entry
 * @access  Private (own watchlist only)
 */
router.put('/:id/watchlist/:movieId',
    watchlistRateLimit,
    auth,
    userIdValidation,
    movieIdValidation,
    watchlistUpdateValidation,
    validateRequest,
    userController.updateWatchlistEntry
);

/**
 * @route   DELETE /api/users/:id/watchlist/:movieId
 * @desc    Remove movie from user's watchlist
 * @access  Private (own watchlist only)
 */
router.delete('/:id/watchlist/:movieId',
    watchlistRateLimit,
    auth,
    userIdValidation,
    movieIdValidation,
    validateRequest,
    userController.removeFromWatchlist
);

/**
 * @route   GET /api/users/:id/watchlist/stats
 * @desc    Get user's watchlist statistics
 * @access  Private (own stats) or Public (if user allows)
 */
router.get('/:id/watchlist/stats',
    auth,
    userIdValidation,
    validateRequest,
    async (req, res) => {
        try {
            const { Watchlist } = require('../models');
            const { id } = req.params;

            // Check if user can access these stats
            if (req.user.id !== id && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const stats = await Watchlist.getWatchlistStats(id);

            res.json({
                success: true,
                data: stats
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Failed to fetch watchlist statistics'
            });
        }
    }
);

// ===== USER REVIEWS ROUTES =====

/**
 * @route   GET /api/users/:id/reviews
 * @desc    Get user's reviews
 * @access  Public
 */
router.get('/:id/reviews',
    profileRateLimit,
    userIdValidation,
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
            .isIn(['createdAt', 'rating'])
            .withMessage('Invalid sort field'),

        query('sortOrder')
            .optional()
            .isIn(['asc', 'desc'])
            .withMessage('Sort order must be asc or desc')
    ],
    validateRequest,
    require('../controllers').reviewController.getUserReviews
);

module.exports = router;
