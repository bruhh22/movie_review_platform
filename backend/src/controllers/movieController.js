const { Movie } = require('../models/Movie');
const{Review} = require('../models/Review')
const {User} = require('../models/User')
const { validationResult } = require('express-validator');
const config = require('../config/config');

/**
 * Get all movies with pagination and filtering
 * GET /api/movies
 * Query params: page, limit, genre, releaseYear, minRating, search, sortBy, sortOrder
 */
const getMovies = async (req, res) => {
    try {
        // Extract query parameters
        const {
            page = 1,
            limit = config.pagination.defaultLimit,
            genre,
            releaseYear,
            minRating,
            search,
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Validate pagination parameters
        const pageNum = parseInt(page);
        const limitNum = Math.min(parseInt(limit), config.pagination.maxLimit);

        if (pageNum < 1 || limitNum < 1) {
            return res.status(400).json({
                success: false,
                message: 'Page and limit must be positive integers'
            });
        }

        // Build filter object
        const filters = {};

        if (search) {
            filters.search = search.trim();
        }

        if (genre) {
            filters.genre = Array.isArray(genre) ? genre : [genre];
        }

        if (releaseYear) {
            if (releaseYear.includes('-')) {
                // Year range (e.g., "2000-2020")
                const [minYear, maxYear] = releaseYear.split('-').map(y => parseInt(y));
                if (!isNaN(minYear) && !isNaN(maxYear)) {
                    filters.releaseYear = { min: minYear, max: maxYear };
                }
            } else {
                // Single year
                const year = parseInt(releaseYear);
                if (!isNaN(year)) {
                    filters.releaseYear = year;
                }
            }
        }

        if (minRating) {
            const rating = parseFloat(minRating);
            if (!isNaN(rating) && rating >= 0 && rating <= 5) {
                filters.minRating = rating;
            }
        }

        // Build sort object
        const sortOptions = {};
        const validSortFields = ['title', 'releaseYear', 'averageRating', 'createdAt'];
        const sortField = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
        sortOptions[sortField] = sortOrder === 'asc' ? 1 : -1;

        // Get movies with filters
        const movies = await Movie.getMoviesWithFilters(filters, {
            page: pageNum,
            limit: limitNum,
            sort: sortOptions
        });

        // Get total count for pagination
        const query = {};
        if (filters.genre) query.genre = { $in: filters.genre };
        if (filters.releaseYear) {
            if (typeof filters.releaseYear === 'object') {
                query.releaseYear = {};
                if (filters.releaseYear.min) query.releaseYear.$gte = filters.releaseYear.min;
                if (filters.releaseYear.max) query.releaseYear.$lte = filters.releaseYear.max;
            } else {
                query.releaseYear = filters.releaseYear;
            }
        }
        if (filters.minRating) query.averageRating = { $gte: filters.minRating };
        if (filters.search) {
            query.$or = [
                { title: { $regex: filters.search, $options: 'i' } },
                { director: { $regex: filters.search, $options: 'i' } },
                { 'cast.name': { $regex: filters.search, $options: 'i' } }
            ];
        }

        const totalMovies = await Movie.countDocuments(query);
        const totalPages = Math.ceil(totalMovies / limitNum);

        res.json({
            success: true,
            data: {
                movies,
                pagination: {
                    currentPage: pageNum,
                    totalPages,
                    totalMovies,
                    hasNextPage: pageNum < totalPages,
                    hasPrevPage: pageNum > 1,
                    nextPage: pageNum < totalPages ? pageNum + 1 : null,
                    prevPage: pageNum > 1 ? pageNum - 1 : null
                },
                filters: {
                    genre: filters.genre || null,
                    releaseYear: filters.releaseYear || null,
                    minRating: filters.minRating || null,
                    search: filters.search || null,
                    sortBy: sortField,
                    sortOrder
                }
            }
        });

    } catch (error) {
        console.error('Error fetching movies:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch movies',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get a specific movie by ID with reviews
 * GET /api/movies/:id
 */
const getMovieById = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate movie ID format
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid movie ID format'
            });
        }

        // Find movie with reviews
        const movie = await Movie.findById(id)
            .populate({
                path: 'reviews',
                populate: {
                    path: 'userId',
                    select: 'username profilePicture joinDate'
                },
                options: { sort: { createdAt: -1 } }
            });

        if (!movie) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found'
            });
        }

        // Get review statistics
        const reviewStats = await Review.aggregate([
            { $match: { movieId: movie._id } },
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
                    averageRating: { $round: ['$averageRating', 1] },
                    ratingDistribution: {
                        1: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 1] } } } },
                        2: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 2] } } } },
                        3: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 3] } } } },
                        4: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 4] } } } },
                        5: { $size: { $filter: { input: '$ratingDistribution', cond: { $eq: ['$$this', 5] } } } }
                    }
                }
            }
        ]);

        const stats = reviewStats[0] || {
            totalReviews: 0,
            averageRating: 0,
            ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
        };

        res.json({
            success: true,
            data: {
                movie,
                reviewStats: stats
            }
        });

    } catch (error) {
        console.error('Error fetching movie:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch movie',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Add a new movie (Admin only)
 * POST /api/movies
 */
const addMovie = async (req, res) => {
    try {
        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // Check if user is admin
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.'
            });
        }

        const {
            title,
            genre,
            releaseYear,
            director,
            cast,
            synopsis,
            posterUrl,
            duration,
            language,
            country
        } = req.body;

        // Check if movie already exists
        const existingMovie = await Movie.findOne({
            title: title.trim(),
            releaseYear
        });

        if (existingMovie) {
            return res.status(409).json({
                success: false,
                message: 'Movie with this title and release year already exists'
            });
        }

        // Create new movie
        const newMovie = new Movie({
            title: title.trim(),
            genre,
            releaseYear,
            director: director.trim(),
            cast: cast.map(member => ({
                name: member.name.trim(),
                character: member.character?.trim()
            })),
            synopsis: synopsis.trim(),
            posterUrl: posterUrl?.trim(),
            duration,
            language: language?.trim(),
            country: country?.trim()
        });

        const savedMovie = await newMovie.save();

        res.status(201).json({
            success: true,
            message: 'Movie added successfully',
            data: savedMovie
        });

    } catch (error) {
        console.error('Error adding movie:', error);

        // Handle duplicate key error
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Movie with this title and release year already exists'
            });
        }

        // Handle validation errors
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
            message: 'Failed to add movie',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Update a movie (Admin only)
 * PUT /api/movies/:id
 */
const updateMovie = async (req, res) => {
    try {
        const { id } = req.params;

        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // Check if user is admin
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.'
            });
        }

        // Validate movie ID format
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid movie ID format'
            });
        }

        const updates = req.body;

        // Clean up text fields
        if (updates.title) updates.title = updates.title.trim();
        if (updates.director) updates.director = updates.director.trim();
        if (updates.synopsis) updates.synopsis = updates.synopsis.trim();
        if (updates.posterUrl) updates.posterUrl = updates.posterUrl.trim();
        if (updates.cast) {
            updates.cast = updates.cast.map(member => ({
                name: member.name.trim(),
                character: member.character?.trim()
            }));
        }

        const updatedMovie = await Movie.findByIdAndUpdate(
            id,
            updates,
            { new: true, runValidators: true }
        );

        if (!updatedMovie) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found'
            });
        }

        res.json({
            success: true,
            message: 'Movie updated successfully',
            data: updatedMovie
        });

    } catch (error) {
        console.error('Error updating movie:', error);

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
            message: 'Failed to update movie',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Delete a movie (Admin only)
 * DELETE /api/movies/:id
 */
const deleteMovie = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if user is admin
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.'
            });
        }

        // Validate movie ID format
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid movie ID format'
            });
        }

        const movie = await Movie.findById(id);
        if (!movie) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found'
            });
        }

        // Delete associated reviews and watchlist entries
        await Promise.all([
            Review.deleteMany({ movieId: id }),
            require('../models').Watchlist.deleteMany({ movieId: id })
        ]);

        // Delete the movie
        await Movie.findByIdAndDelete(id);

        res.json({
            success: true,
            message: 'Movie deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting movie:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete movie',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get featured/trending movies
 * GET /api/movies/featured
 */
const getFeaturedMovies = async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        const limitNum = Math.min(parseInt(limit), 20);

        // Get movies with highest ratings and recent releases
        const [topRated, recentlyAdded, trending] = await Promise.all([
            Movie.find({ averageRating: { $gte: 4.0 } })
                .sort({ averageRating: -1, totalRatings: -1 })
                .limit(limitNum)
                .select('title genre releaseYear director posterUrl averageRating totalRatings'),

            Movie.find()
                .sort({ createdAt: -1 })
                .limit(limitNum)
                .select('title genre releaseYear director posterUrl averageRating totalRatings'),

            // Movies with most reviews in last 30 days
            Movie.aggregate([
                {
                    $lookup: {
                        from: 'reviews',
                        localField: '_id',
                        foreignField: 'movieId',
                        as: 'recentReviews',
                        pipeline: [
                            {
                                $match: {
                                    createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
                                }
                            }
                        ]
                    }
                },
                {
                    $addFields: {
                        recentReviewCount: { $size: '$recentReviews' }
                    }
                },
                {
                    $match: {
                        recentReviewCount: { $gt: 0 }
                    }
                },
                {
                    $sort: { recentReviewCount: -1 }
                },
                {
                    $limit: limitNum
                },
                {
                    $project: {
                        title: 1,
                        genre: 1,
                        releaseYear: 1,
                        director: 1,
                        posterUrl: 1,
                        averageRating: 1,
                        totalRatings: 1,
                        recentReviewCount: 1
                    }
                }
            ])
        ]);

        res.json({
            success: true,
            data: {
                topRated,
                recentlyAdded,
                trending
            }
        });

    } catch (error) {
        console.error('Error fetching featured movies:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch featured movies',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    getMovies,
    getMovieById,
    addMovie,
    updateMovie,
    deleteMovie,
    getFeaturedMovies
};
