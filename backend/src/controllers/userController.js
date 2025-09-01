const { User, Review, Watchlist, Movie } = require('../models');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/config');
const multer = require('multer');
const path = require('path');

/**
 * Register a new user
 * POST /api/users/register
 */
const registerUser = async (req, res) => {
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

        const { username, email, password, bio, favoriteGenres } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({
            $or: [
                { email: email.toLowerCase() },
                { username: username.toLowerCase() }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: existingUser.email === email.toLowerCase()
                    ? 'Email already registered'
                    : 'Username already taken'
            });
        }

        // Create new user
        const newUser = new User({
            username: username.trim(),
            email: email.toLowerCase().trim(),
            password,
            bio: bio?.trim(),
            favoriteGenres: favoriteGenres || []
        });

        const savedUser = await newUser.save();

        // Generate JWT token
        const token = savedUser.generateAuthToken();

        // Remove password from response
        const userResponse = savedUser.toPublicJSON();

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                user: userResponse,
                token
            }
        });

    } catch (error) {
        console.error('Error registering user:', error);

        // Handle duplicate key error
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern)[0];
            return res.status(409).json({
                success: false,
                message: `${field === 'email' ? 'Email' : 'Username'} already exists`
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
            message: 'Failed to register user',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Login user
 * POST /api/users/login
 */
const loginUser = async (req, res) => {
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

        const { email, password } = req.body;

        // Find user by email and check if active
        const user = await User.findByCredentials(email.toLowerCase(), password);

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Account has been deactivated. Please contact support.'
            });
        }

        // Generate JWT token
        const token = user.generateAuthToken();

        // Remove password from response
        const userResponse = user.toPublicJSON();

        res.json({
            success: true,
            message: 'Login successful',
            data: {
                user: userResponse,
                token
            }
        });

    } catch (error) {
        console.error('Error logging in user:', error);

        if (error.message === 'Invalid login credentials') {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to login',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get user profile with review history and statistics
 * GET /api/users/:id
 */
const getUserProfile = async (req, res) => {
    try {
        const { id } = req.params;
        const { includeReviews = 'true', page = 1, limit = 10 } = req.query;

        // Validate user ID format
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID format'
            });
        }

        // Find user
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Check if user is active
        if (!user.isActive) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Get user statistics
        const [userStats, watchlistStats] = await Promise.all([
            User.getUserStats(id),
            Watchlist.getWatchlistStats(id)
        ]);

        // Prepare response
        const userProfile = {
            ...user.toPublicJSON(),
            stats: {
                ...userStats,
                watchlist: watchlistStats
            }
        };

        // Include reviews if requested
        if (includeReviews === 'true') {
            const pageNum = parseInt(page);
            const limitNum = Math.min(parseInt(limit), 50);

            const reviews = await Review.find({ userId: id })
                .populate('movieId', 'title posterUrl releaseYear')
                .sort({ createdAt: -1 })
                .limit(limitNum)
                .skip((pageNum - 1) * limitNum);

            const totalReviews = await Review.countDocuments({ userId: id });
            const totalPages = Math.ceil(totalReviews / limitNum);

            userProfile.reviews = {
                data: reviews,
                pagination: {
                    currentPage: pageNum,
                    totalPages,
                    totalReviews,
                    hasNextPage: pageNum < totalPages,
                    hasPrevPage: pageNum > 1
                }
            };
        }

        // Check if requesting user is following this user (if authenticated)
        if (req.user && req.user.id !== id) {
            const requestingUser = await User.findById(req.user.id);
            userProfile.isFollowing = requestingUser.following.includes(id);
            userProfile.isFollower = user.followers.includes(req.user.id);
        }

        res.json({
            success: true,
            data: userProfile
        });

    } catch (error) {
        console.error('Error fetching user profile:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user profile',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Update user profile
 * PUT /api/users/:id
 */
const updateUserProfile = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if user is updating their own profile or is admin
        if (req.user.id !== id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only update your own profile.'
            });
        }

        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const updates = req.body;

        // Clean up text fields
        if (updates.username) updates.username = updates.username.trim();
        if (updates.email) updates.email = updates.email.toLowerCase().trim();
        if (updates.bio) updates.bio = updates.bio.trim();

        // Handle password update
        if (updates.password) {
            const salt = await bcrypt.genSalt(config.security.bcryptSaltRounds);
            updates.password = await bcrypt.hash(updates.password, salt);
        }

        // Remove fields that shouldn't be updated directly
        delete updates.joinDate;
        delete updates.role; // Only admin can change roles
        delete updates._id;

        const updatedUser = await User.findByIdAndUpdate(
            id,
            updates,
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: updatedUser.toPublicJSON()
        });

    } catch (error) {
        console.error('Error updating user profile:', error);

        // Handle duplicate key error
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern)[0];
            return res.status(409).json({
                success: false,
                message: `${field === 'email' ? 'Email' : 'Username'} already exists`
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
            message: 'Failed to update profile',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Get user's watchlist
 * GET /api/users/:id/watchlist
 */
const getUserWatchlist = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            status,
            priority,
            page = 1,
            limit = 10,
            sortBy = 'dateAdded',
            sortOrder = 'desc'
        } = req.query;

        // Check if user is accessing their own watchlist or is admin
        if (req.user.id !== id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only view your own watchlist.'
            });
        }

        const pageNum = parseInt(page);
        const limitNum = Math.min(parseInt(limit), 50);

        // Build filters
        const filters = {};
        if (status) filters.watchStatus = status;
        if (priority) filters.priority = priority;

        // Build sort options
        const sortOptions = {};
        const validSortFields = ['dateAdded', 'priority', 'watchStatus'];
        const sortField = validSortFields.includes(sortBy) ? sortBy : 'dateAdded';
        sortOptions[sortField] = sortOrder === 'asc' ? 1 : -1;

        const watchlist = await Watchlist.getUserWatchlist(id, filters, {
            page: pageNum,
            limit: limitNum,
            sort: sortOptions
        });

        // Get total count
        const totalItems = await Watchlist.countDocuments({ userId: id, ...filters });
        const totalPages = Math.ceil(totalItems / limitNum);

        // Get watchlist statistics
        const stats = await Watchlist.getWatchlistStats(id);

        res.json({
            success: true,
            data: {
                watchlist,
                pagination: {
                    currentPage: pageNum,
                    totalPages,
                    totalItems,
                    hasNextPage: pageNum < totalPages,
                    hasPrevPage: pageNum > 1
                },
                stats
            }
        });

    } catch (error) {
        console.error('Error fetching watchlist:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch watchlist',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Add movie to watchlist
 * POST /api/users/:id/watchlist
 */
const addToWatchlist = async (req, res) => {
    try {
        const { id } = req.params;
        const { movieId, priority = 'medium', personalNotes, remindMe, reminderDate } = req.body;

        // Check if user is accessing their own watchlist
        if (req.user.id !== id) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only modify your own watchlist.'
            });
        }

        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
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

        // Check if movie is already in watchlist
        const existingEntry = await Watchlist.findOne({ userId: id, movieId });
        if (existingEntry) {
            return res.status(409).json({
                success: false,
                message: 'Movie is already in your watchlist'
            });
        }

        // Create watchlist entry
        const watchlistEntry = new Watchlist({
            userId: id,
            movieId,
            priority,
            personalNotes: personalNotes?.trim(),
            remindMe: remindMe || false,
            reminderDate: remindMe && reminderDate ? new Date(reminderDate) : null
        });

        const savedEntry = await watchlistEntry.save();

        res.status(201).json({
            success: true,
            message: 'Movie added to watchlist successfully',
            data: savedEntry
        });

    } catch (error) {
        console.error('Error adding to watchlist:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Movie is already in your watchlist'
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
            message: 'Failed to add movie to watchlist',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Update watchlist entry
 * PUT /api/users/:id/watchlist/:movieId
 */
const updateWatchlistEntry = async (req, res) => {
    try {
        const { id, movieId } = req.params;

        // Check if user is accessing their own watchlist
        if (req.user.id !== id) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only modify your own watchlist.'
            });
        }

        const updates = req.body;

        const updatedEntry = await Watchlist.findOneAndUpdate(
            { userId: id, movieId },
            updates,
            { new: true, runValidators: true }
        );

        if (!updatedEntry) {
            return res.status(404).json({
                success: false,
                message: 'Watchlist entry not found'
            });
        }

        res.json({
            success: true,
            message: 'Watchlist entry updated successfully',
            data: updatedEntry
        });

    } catch (error) {
        console.error('Error updating watchlist entry:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update watchlist entry',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Remove movie from watchlist
 * DELETE /api/users/:id/watchlist/:movieId
 */
const removeFromWatchlist = async (req, res) => {
    try {
        const { id, movieId } = req.params;

        // Check if user is accessing their own watchlist
        if (req.user.id !== id) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. You can only modify your own watchlist.'
            });
        }

        const deletedEntry = await Watchlist.findOneAndDelete({ userId: id, movieId });

        if (!deletedEntry) {
            return res.status(404).json({
                success: false,
                message: 'Movie not found in watchlist'
            });
        }

        res.json({
            success: true,
            message: 'Movie removed from watchlist successfully'
        });

    } catch (error) {
        console.error('Error removing from watchlist:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to remove movie from watchlist',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

/**
 * Follow/Unfollow a user
 * POST/DELETE /api/users/:id/follow
 */
const toggleFollowUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { action } = req.body; // 'follow' or 'unfollow'

        // Can't follow yourself
        if (req.user.id === id) {
            return res.status(400).json({
                success: false,
                message: 'You cannot follow yourself'
            });
        }

        // Check if target user exists
        const targetUser = await User.findById(id);
        if (!targetUser || !targetUser.isActive) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const currentUser = await User.findById(req.user.id);
        const isCurrentlyFollowing = currentUser.following.includes(id);

        if (action === 'follow' && !isCurrentlyFollowing) {
            // Add to following/followers
            currentUser.following.push(id);
            targetUser.followers.push(req.user.id);

            await Promise.all([currentUser.save(), targetUser.save()]);

            res.json({
                success: true,
                message: `You are now following ${targetUser.username}`,
                data: { isFollowing: true }
            });

        } else if (action === 'unfollow' && isCurrentlyFollowing) {
            // Remove from following/followers
            currentUser.following.pull(id);
            targetUser.followers.pull(req.user.id);

            await Promise.all([currentUser.save(), targetUser.save()]);

            res.json({
                success: true,
                message: `You unfollowed ${targetUser.username}`,
                data: { isFollowing: false }
            });

        } else {
            res.status(400).json({
                success: false,
                message: action === 'follow'
                    ? 'You are already following this user'
                    : 'You are not following this user'
            });
        }

    } catch (error) {
        console.error('Error toggling follow:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update follow status',
            error: config.server.env === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    getUserProfile,
    updateUserProfile,
    getUserWatchlist,
    addToWatchlist,
    updateWatchlistEntry,
    removeFromWatchlist,
    toggleFollowUser
};
