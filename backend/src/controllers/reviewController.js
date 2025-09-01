const { Review, Movie, User } = require('../models');
const { validationResult } = require('express-validator');
const config = require('../config/config');

/**
 * Get reviews for a specific movie
 * GET /api/movies/:movieId/reviews
 */
const getReviewsForMovie = async (req, res) => {
    try {
        const { movieId } = req.params;
        const {
            page = 1,
            limit = 10,
            sortBy = 'createdAt',
            sortOrder = 'desc',
            rating,
            spoilerAlert = 'all'
        } = req.query;

        // Validate movie ID format
        if (!movieId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid movie ID format'
            });
        }

        // Verify movie exists
        const movie = await Movie.findById(movieId);
        if (!movie) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found'
            });
        }

        const pageNum = parseInt(page);
        const limitNum = Math.min(parseInt(limit), 50);

        // Build filter object
        const filters = { movieId };

        if (rating) {
            const ratingNum = parseInt(rating);
            if (ratingNum >= 1 && ratingNum <= 5) {
                filters.rating = ratingNum;
            }
        }

        if (spoilerAlert !== 'all') {
            filters.spoilerAlert = spoilerAlert === 'true';
        }

        // Build sort options
        const sortOptions = {};
        const validSortFields = ['createdAt', 'rating', 'helpful'];
        let sortField = validSortFields.includes(sortBy) ? sortBy : 'createdAt';

        if (sortField === 'helpful') {
            // For helpful sorting, we need to use aggregation
            const reviews = await Review.aggregate([
                { $match: filters },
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
                { $sort: { helpfulCount: sortOrder === 'asc' ? 1 : -1, createdAt: -1 } },
                { $skip: (pageNum - 1) * limitNum },
                { $limit: limitNum },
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
                { $unwind: '$user' }
            ]);

            const totalReviews = await Review.countDocuments(filters);
            const totalPages = Math.ceil(totalReviews / limitNum);

            return res.json({
                success: true,
                data: {
                    reviews,
                    pagination: {
                        currentPage: pageNum,
                        totalPages,
                        totalReviews,
                        hasNextPage: pageNum < totalPages,
                        hasPrevPage: pageNum > 1
                    }
                }
            });
        }

        // Regular sorting
        sortOptions[sortField] = sortOrder === 'asc' ? 1 : -1;
        if (sortField !== 'createdAt') {
            sortOptions.createdAt = -1; // Secondary sort
        }

        const reviews = await Review.getReviewsWithFilters(filters, {
            page: pageNum,
            limit: limitNum,
            sort: sortOptions
        });

        const totalReviews = await Review.countDocuments(filters);
        const totalPages = Math.ceil(totalReviews / limitNum);

        // Add helpful status for authenticated user
        if (req.user) {
            reviews.forEach(review => {
                review.userHelpfulStatus = review.isHelpfulByUser(req.user.id);
            });
        }

        res.json({
            success: true,
            data: {
                reviews,
                pagination: {
                    currentPage: pageNum,
                    totalPages,
                    totalReviews,
                    hasNextPage: pageNum < totalPages,
                    hasPrevPage: pageNum > 1
                }
            }
        });

    } catch (error) {
        console.error('Error fetching reviews:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch reviews',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Add a new review for a movie
 * POST /api/movies/:movieId/reviews
 */
const addReview = async (req, res) => {
    try {
        const { movieId } = req.params;
        const { rating, reviewText, spoilerAlert = false } = req.body;

        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // Validate movie ID format
        if (!movieId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid movie ID format'
            });
        }

        // Verify movie exists
        const movie = await Movie.findById(movieId);
        if (!movie) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found'
            });
        }

        // Check if user already reviewed this movie
        const existingReview = await Review.findOne({
            userId: req.user.id,
            movieId
        });

        if (existingReview) {
            return res.status(409).json({
                success: false,
                message: 'You have already reviewed this movie. Use PUT to update your review.'
            });
        }

        // Create new review
        const newReview = new Review({
            userId: req.user.id,
            movieId,
            rating: parseInt(rating),
            reviewText: reviewText.trim(),
            spoilerAlert
        });

        const savedReview = await newReview.save();

        // Populate user information
        await savedReview.populate('userId', 'username profilePicture joinDate');

        res.status(201).json({
            success: true,
            message: 'Review added successfully',
            data: savedReview
        });

    } catch (error) {
        console.error('Error adding review:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'You have already reviewed this movie'
            });
        }

        if (error.name === 'ValidationError') {
            const validationErrors = Object.keys(error.errors).map(key => ({
                field: key,
                message: error.errors[key].message
            }));

            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: validationErrors
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to add review',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Update a review
 * PUT /api/reviews/:reviewId
 */
const updateReview = async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { rating, reviewText, spoilerAlert } = req.body;

        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // Validate review ID format
        if (!reviewId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid review ID format'
            });
        }

        // Find the review
        const review = await Review.findById(reviewId);
        if (!review) {
            return res.status(404).json({
                success: false,
                message: 'Review not found'
            });
        }

        // Check if user owns the review or is admin
        if (review.userId.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only update your own reviews.'
            });
        }

        // Update the review
        const updates = {};
        if (rating !== undefined) updates.rating = parseInt(rating);
        if (reviewText !== undefined) updates.reviewText = reviewText.trim();
        if (spoilerAlert !== undefined) updates.spoilerAlert = spoilerAlert;

        const updatedReview = await Review.findByIdAndUpdate(
            reviewId,
            updates,
            { new: true, runValidators: true }
        ).populate('userId', 'username profilePicture joinDate');

        // Update movie rating (the post middleware should handle this, but let's be safe)
        const movie = await Movie.findById(review.movieId);
        if (movie) {
            await movie.updateAverageRating();
        }

        res.json({
            success: true,
            message: 'Review updated successfully',
            data: updatedReview
        });

    } catch (error) {
        console.error('Error updating review:', error);

        if (error.name === 'ValidationError') {
            const validationErrors = Object.keys(error.errors).map(key => ({
                field: key,
                message: error.errors[key].message
            }));

            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: validationErrors
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to update review',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Delete a review
 * DELETE /api/reviews/:reviewId
 */
const deleteReview = async (req, res) => {
    try {
        const { reviewId } = req.params;

        // Validate review ID format
        if (!reviewId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid review ID format'
            });
        }

        // Find the review
        const review = await Review.findById(reviewId);
        if (!review) {
            return res.status(404).json({
                success: false,
                message: 'Review not found'
            });
        }

        // Check if user owns the review or is admin
        if (review.userId.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only delete your own reviews.'
            });
        }

        // Store movie ID for rating update
        const movieId = review.movieId;

        // Delete the review
        await Review.findByIdAndDelete(reviewId);

        // Update movie rating
        const movie = await Movie.findById(movieId);
        if (movie) {
            await movie.updateAverageRating();
        }

        res.json({
            success: true,
            message: 'Review deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete review',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get user's reviews
 * GET /api/users/:userId/reviews
 */
const getUserReviews = async (req, res) => {
    try {
        const { userId } = req.params;
        const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

        // Validate user ID format
        if (!userId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID format'
            });
        }

        // Verify user exists
        const user = await User.findById(userId);
        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const pageNum = parseInt(page);
        const limitNum = Math.min(parseInt(limit), 50);

        // Build sort options
        const sortOptions = {};
        const validSortFields = ['createdAt', 'rating'];
        const sortField = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
        sortOptions[sortField] = sortOrder === 'asc' ? 1 : -1;

        const reviews = await Review.find({ userId })
            .populate('movieId', 'title posterUrl releaseYear genre')
            .sort(sortOptions)
            .limit(limitNum)
            .skip((pageNum - 1) * limitNum);

        const totalReviews = await Review.countDocuments({ userId });
        const totalPages = Math.ceil(totalReviews / limitNum);

        // Add helpful status for authenticated user
        if (req.user && req.user.id !== userId) {
            reviews.forEach(review => {
                review.userHelpfulStatus = review.isHelpfulByUser(req.user.id);
            });
        }

        res.json({
            success: true,
            data: {
                reviews,
                user: {
                    _id: user._id,
                    username: user.username,
                    profilePicture: user.profilePicture
                },
                pagination: {
                    currentPage: pageNum,
                    totalPages,
                    totalReviews,
                    hasNextPage: pageNum < totalPages,
                    hasPrevPage: pageNum > 1
                }
            }
        });

    } catch (error) {
        console.error('Error fetching user reviews:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user reviews',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Mark review as helpful or not helpful
 * POST /api/reviews/:reviewId/helpful
 */
const toggleReviewHelpful = async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { isHelpful } = req.body;

        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // Validate review ID format
        if (!reviewId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid review ID format'
            });
        }

        // Find the review
        const review = await Review.findById(reviewId);
        if (!review) {
            return res.status(404).json({
                success: false,
                message: 'Review not found'
            });
        }

        // Can't mark own review as helpful
        if (review.userId.toString() === req.user.id) {
            return res.status(400).json({
                success: false,
                message: 'You cannot mark your own review as helpful'
            });
        }

        // Toggle helpful status
        const updatedReview = await review.toggleHelpful(req.user.id, isHelpful);

        res.json({
            success: true,
            message: isHelpful
                ? 'Review marked as helpful'
                : 'Review marked as not helpful',
            data: {
                helpfulCount: updatedReview.helpfulCount,
                notHelpfulCount: updatedReview.notHelpfulCount,
                userStatus: isHelpful
            }
        });

    } catch (error) {
        console.error('Error toggling review helpful status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update helpful status',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get review statistics for a movie
 * GET /api/movies/:movieId/reviews/stats
 */
const getReviewStats = async (req, res) => {
    try {
        const { movieId } = req.params;

        // Validate movie ID format
        if (!movieId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid movie ID format'
            });
        }

        // Verify movie exists
        const movie = await Movie.findById(movieId);
        if (!movie) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found'
            });
        }

        // Get detailed review statistics
        const stats = await Review.aggregate([
            { $match: { movieId: movie._id } },
            {
                $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: '$rating' },
                    ratings: { $push: '$rating' }
                }
            },
            {
                $project: {
                    _id: 0,
                    totalReviews: 1,
                    averageRating: { $round: ['$averageRating', 2] },
                    ratingDistribution: {
                        5: { $size: { $filter: { input: '$ratings', cond: { $eq: ['$$this', 5] } } } },
                        4: { $size: { $filter: { input: '$ratings', cond: { $eq: ['$$this', 4] } } } },
                        3: { $size: { $filter: { input: '$ratings', cond: { $eq: ['$$this', 3] } } } },
                        2: { $size: { $filter: { input: '$ratings', cond: { $eq: ['$$this', 2] } } } },
                        1: { $size: { $filter: { input: '$ratings', cond: { $eq: ['$$this', 1] } } } }
                    }
                }
            }
        ]);

        const result = stats[0] || {
            totalReviews: 0,
            averageRating: 0,
            ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
        };

        // Get recent reviews count (last 30 days)
        const recentCount = await Review.countDocuments({
            movieId,
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        });

        result.recentReviews = recentCount;

        res.json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('Error fetching review stats:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch review statistics',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get recent reviews across all movies
 * GET /api/reviews/recent
 */
const getRecentReviews = async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        const limitNum = Math.min(parseInt(limit), 50);

        const recentReviews = await Review.getRecentReviews(limitNum);

        // Add helpful status for authenticated user
        if (req.user) {
            recentReviews.forEach(review => {
                review.userHelpfulStatus = review.isHelpfulByUser(req.user.id);
            });
        }

        res.json({
            success: true,
            data: recentReviews
        });

    } catch (error) {
        console.error('Error fetching recent reviews:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch recent reviews',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    getReviewsForMovie,
    addReview,
    updateReview,
    deleteReview,
    getUserReviews,
    toggleReviewHelpful,
    getReviewStats,
    getRecentReviews
};
