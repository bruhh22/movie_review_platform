const express = require('express');
const { body, param, query } = require('express-validator');
const { reviewController } = require('../controllers');
const auth = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validation');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for review operations
const reviewRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 30, // limit each IP to 30 review operations per window
    message: {
        success: false,
        message: 'Too many review operations, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// Rate limiting for helpful voting
const helpfulRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 helpful votes per window
    message: {
        success: false,
        message: 'Too many voting attempts, please try again later'
    }
});

// Rate limiting for public review access
const publicRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // limit each IP to 200 requests per window
    message: {
        success: false,
        message: 'Too many requests, please try again later'
    }
});

// Input validation schemas
const reviewUpdateValidation = [
    body('rating')
        .optional()
        .isInt({ min: 1, max: 5 })
        .withMessage('Rating must be between 1 and 5'),

    body('reviewText')
        .optional()
        .trim()
        .isLength({ min: 10, max: 2000 })
        .withMessage('Review text must be between 10 and 2000 characters'),

    body('spoilerAlert')
        .optional()
        .isBoolean()
        .withMessage('Spoiler alert must be a boolean value')
];

const helpfulValidation = [
    body('isHelpful')
        .isBoolean()
        .withMessage('Is helpful must be a boolean value')
];

// Parameter validation
const reviewIdValidation = [
    param('reviewId')
        .isMongoId()
        .withMessage('Invalid review ID format')
];

const movieIdValidation = [
    param('movieId')
        .isMongoId()
        .withMessage('Invalid movie ID format')
];

// Query parameter validation
const reviewQueryValidation = [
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
        .withMessage('Rating filter must be between 1 and 5'),

    query('spoilerAlert')
        .optional()
        .isIn(['true', 'false', 'all'])
        .withMessage('Spoiler alert filter must be true, false, or all')
];

// ===== INDIVIDUAL REVIEW OPERATIONS =====

/**
 * @route   GET /api/reviews/:reviewId
 * @desc    Get specific review by ID
 * @access  Public
 */
router.get('/:reviewId',
    publicRateLimit,
    reviewIdValidation,
    validateRequest,
    async (req, res) => {
        try {
            const { Review } = require('../models');
            const { reviewId } = req.params;

            const review = await Review.findById(reviewId)
                .populate('userId', 'username profilePicture joinDate')
                .populate('movieId', 'title posterUrl releaseYear genre');

            if (!review) {
                return res.status(404).json({
                    success: false,
                    message: 'Review not found'
                });
            }

            // Add helpful status for authenticated user
            if (req.user) {
                review.userHelpfulStatus = review.isHelpfulByUser(req.user.id);
            }

            res.json({
                success: true,
                data: review
            });

        } catch (error) {
            console.error('Error fetching review:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch review'
            });
        }
    }
);

/**
 * @route   PUT /api/reviews/:reviewId
 * @desc    Update a review
 * @access  Private (review owner or admin)
 */
router.put('/:reviewId',
    reviewRateLimit,
    auth,
    reviewIdValidation,
    reviewUpdateValidation,
    validateRequest,
    reviewController.updateReview
);

/**
 * @route   DELETE /api/reviews/:reviewId
 * @desc    Delete a review
 * @access  Private (review owner or admin)
 */
router.delete('/:reviewId',
    reviewRateLimit,
    auth,
    reviewIdValidation,
    validateRequest,
    reviewController.deleteReview
);

// ===== REVIEW INTERACTION ROUTES =====

/**
 * @route   POST /api/reviews/:reviewId/helpful
 * @desc    Mark review as helpful or not helpful
 * @access  Private
 */
router.post('/:reviewId/helpful',
    helpfulRateLimit,
    auth,
    reviewIdValidation,
    helpfulValidation,
    validateRequest,
    reviewController.toggleReviewHelpful
);

/**
 * @route   GET /api/reviews/:reviewId/helpful
 * @desc    Get helpful statistics for a review
 * @access  Public
 */
router.get('/:reviewId/helpful',
    publicRateLimit,
    reviewIdValidation,
    validateRequest,
    async (req, res) => {
        try {
            const { Review } = require('../models');
            const { reviewId } = req.params;

            const review = await Review.findById(reviewId);

            if (!review) {
                return res.status(404).json({
                    success: false,
                    message: 'Review not found'
                });
            }

            const stats = {
                helpfulCount: review.helpfulCount,
                notHelpfulCount: review.notHelpfulCount,
                totalVotes: review.helpfulCount + review.notHelpfulCount
            };

            // Add user's vote status if authenticated
            if (req.user) {
                stats.userStatus = review.isHelpfulByUser(req.user.id);
            }

            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            console.error('Error fetching helpful stats:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch helpful statistics'
            });
        }
    }
);

// ===== GENERAL REVIEW ROUTES =====

/**
 * @route   GET /api/reviews/recent
 * @desc    Get recent reviews across all movies
 * @access  Public
 */
router.get('/recent',
    publicRateLimit,
    [
        query('limit')
            .optional()
            .isInt({ min: 1, max: 50 })
            .withMessage('Limit must be between 1 and 50')
    ],
    validateRequest,
    reviewController.getRecentReviews
);

/**
 * @route   GET /api/reviews/trending
 * @desc    Get trending reviews (most helpful in recent time)
 * @access  Public
 */
router.get('/trending',
    publicRateLimit,
    [
        query('limit')
            .optional()
            .isInt({ min: 1, max: 20 })
            .withMessage('Limit must be between 1 and 20'),

        query('days')
            .optional()
            .isInt({ min: 1, max: 30 })
            .withMessage('Days must be between 1 and 30')
    ],
    validateRequest,
    async (req, res) => {
        try {
            const { Review } = require('../models');
            const { limit = 10, days = 7 } = req.query;

            const startDate = new Date();
            startDate.setDate(startDate.getDate() - parseInt(days));

            const trendingReviews = await Review.aggregate([
                {
                    $match: {
                        createdAt: { $gte: startDate }
                    }
                },
                {
                    $addFields: {
                        helpfulCount: {
                            $size: {
                                $filter: {
                                    input: { $ifNull: ['$helpful', []] },
                                    cond: { $eq: ['$$this.isHelpful', true] }
                                }
                            }
                        }
                    }
                },
                {
                    $match: {
                        helpfulCount: { $gte: 1 }
                    }
                },
                {
                    $sort: { helpfulCount: -1, createdAt: -1 }
                },
                {
                    $limit: parseInt(limit)
                },
                {
                    $lookup: {
                        from: 'users',
                        localField: 'userId',
                        foreignField: '_id',
                        as: 'user',
                        pipeline: [
                            { $project: { username: 1, profilePicture: 1, joinDate: 1 } }
                        ]
                    }
                },
                { $unwind: '$user' },
                {
                    $lookup: {
                        from: 'movies',
                        localField: 'movieId',
                        foreignField: '_id',
                        as: 'movie',
                        pipeline: [
                            { $project: { title: 1, posterUrl: 1, releaseYear: 1, genre: 1 } }
                        ]
                    }
                },
                { $unwind: '$movie' }
            ]);

            res.json({
                success: true,
                data: trendingReviews
            });

        } catch (error) {
            console.error('Error fetching trending reviews:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch trending reviews'
            });
        }
    }
);

/**
 * @route   GET /api/reviews/top-rated
 * @desc    Get top-rated reviews (highest ratings with good content)
 * @access  Public
 */
router.get('/top-rated',
    publicRateLimit,
    [
        query('limit')
            .optional()
            .isInt({ min: 1, max: 20 })
            .withMessage('Limit must be between 1 and 20'),

        query('minLength')
            .optional()
            .isInt({ min: 50, max: 500 })
            .withMessage('Minimum length must be between 50 and 500 characters')
    ],
    validateRequest,
    async (req, res) => {
        try {
            const { Review } = require('../models');
            const { limit = 10, minLength = 100 } = req.query;

            const topRatedReviews = await Review.find({
                rating: { $gte: 4 },
                $expr: { $gte: [{ $strLenCP: '$reviewText' }, parseInt(minLength)] }
            })
                .populate('userId', 'username profilePicture joinDate')
                .populate('movieId', 'title posterUrl releaseYear genre averageRating')
                .sort({ rating: -1, createdAt: -1 })
                .limit(parseInt(limit));

            res.json({
                success: true,
                data: topRatedReviews
            });

        } catch (error) {
            console.error('Error fetching top-rated reviews:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch top-rated reviews'
            });
        }
    }
);

/**
 * @route   GET /api/reviews/search
 * @desc    Search reviews by content
 * @access  Public
 */
router.get('/search',
    publicRateLimit,
    [
        query('q')
            .trim()
            .isLength({ min: 1, max: 100 })
            .withMessage('Search query must be between 1 and 100 characters'),

        query('page')
            .optional()
            .isInt({ min: 1 })
            .withMessage('Page must be a positive integer'),

        query('limit')
            .optional()
            .isInt({ min: 1, max: 50 })
            .withMessage('Limit must be between 1 and 50'),

        query('rating')
            .optional()
            .isInt({ min: 1, max: 5 })
            .withMessage('Rating filter must be between 1 and 5'),

        query('sortBy')
            .optional()
            .isIn(['createdAt', 'rating', 'relevance'])
            .withMessage('Invalid sort field')
    ],
    validateRequest,
    async (req, res) => {
        try {
            const { Review } = require('../models');
            const { q, page = 1, limit = 10, rating, sortBy = 'relevance' } = req.query;

            const pageNum = parseInt(page);
            const limitNum = parseInt(limit);

            // Build search query
            const searchQuery = {
                $text: { $search: q }
            };

            if (rating) {
                searchQuery.rating = parseInt(rating);
            }

            // Build sort options
            let sortOptions = {};
            if (sortBy === 'relevance') {
                sortOptions = { score: { $meta: 'textScore' } };
            } else if (sortBy === 'rating') {
                sortOptions = { rating: -1, createdAt: -1 };
            } else {
                sortOptions = { createdAt: -1 };
            }

            const reviews = await Review.find(searchQuery)
                .populate('userId', 'username profilePicture joinDate')
                .populate('movieId', 'title posterUrl releaseYear genre')
                .sort(sortOptions)
                .skip((pageNum - 1) * limitNum)
                .limit(limitNum);

            const totalResults = await Review.countDocuments(searchQuery);
            const totalPages = Math.ceil(totalResults / limitNum);

            res.json({
                success: true,
                data: {
                    reviews,
                    pagination: {
                        currentPage: pageNum,
                        totalPages,
                        totalResults,
                        hasNextPage: pageNum < totalPages,
                        hasPrevPage: pageNum > 1
                    },
                    searchQuery: q
                }
            });

        } catch (error) {
            console.error('Error searching reviews:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to search reviews'
            });
        }
    }
);

/**
 * @route   GET /api/reviews/stats
 * @desc    Get platform-wide review statistics
 * @access  Public
 */
router.get('/stats',
    publicRateLimit,
    async (req, res) => {
        try {
            const { Review, Movie, User } = require('../models');

            const [reviewStats, userStats, movieStats] = await Promise.all([
                // Review statistics
                Review.aggregate([
                    {
                        $group: {
                            _id: null,
                            totalReviews: { $sum: 1 },
                            averageRating: { $avg: '$rating' },
                            ratingDistribution: {
                                $push: '$rating'
                            }
                        }
                    },
                    {
                        $project: {
                            _id: 0,
                            totalReviews: 1,
                            averageRating: { $round: ['$averageRating', 2] },
                            ratingDistribution: {
                                1: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 1] } } } },
                                2: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 2] } } } },
                                3: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 3] } } } },
                                4: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 4] } } } },
                                5: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 5] } } } }
                            }
                        }
                    }
                ]),

                // User statistics
                User.aggregate([
                    {
                        $group: {
                            _id: null,
                            totalUsers: { $sum: 1 },
                            activeUsers: {
                                $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
                            }
                        }
                    }
                ]),

                // Movie statistics
                Movie.aggregate([
                    {
                        $group: {
                            _id: null,
                            totalMovies: { $sum: 1 },
                            averageMovieRating: { $avg: '$averageRating' }
                        }
                    }
                ])
            ]);

            const stats = {
                reviews: reviewStats[0] || {
                    totalReviews: 0,
                    averageRating: 0,
                    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
                },
                users: userStats[0] || {
                    totalUsers: 0,
                    activeUsers: 0
                },
                movies: movieStats[0] || {
                    totalMovies: 0,
                    averageMovieRating: 0
                }
            };

            // Recent activity (last 30 days)
            const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            const recentActivity = await Review.countDocuments({
                createdAt: { $gte: thirtyDaysAgo }
            });

            stats.recentActivity = {
                reviewsLast30Days: recentActivity
            };

            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            console.error('Error fetching platform stats:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch platform statistics'
            });
        }
    }
);

module.exports = router;
