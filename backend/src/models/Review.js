const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    movieId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Movie',
        required: [true, 'Movie ID is required']
    },
    rating: {
        type: Number,
        required: [true, 'Rating is required'],
        min: [1, 'Rating must be at least 1'],
        max: [5, 'Rating cannot exceed 5'],
        validate: {
            validator: Number.isInteger,
            message: 'Rating must be a whole number'
        }
    },
    reviewText: {
        type: String,
        required: [true, 'Review text is required'],
        trim: true,
        minlength: [10, 'Review must be at least 10 characters long'],
        maxlength: [2000, 'Review cannot exceed 2000 characters']
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    // Additional review features
    helpful: [{
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        isHelpful: {
            type: Boolean,
            default: true
        }
    }],
    spoilerAlert: {
        type: Boolean,
        default: false
    },
    verified: {
        type: Boolean,
        default: false // For verified purchase/viewing
    }
}, {
    timestamps: true
});

// Compound index to ensure one review per user per movie
reviewSchema.index({ userId: 1, movieId: 1 }, { unique: true });

// Indexes for better performance
reviewSchema.index({ movieId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, createdAt: -1 });
reviewSchema.index({ rating: -1 });
reviewSchema.index({ timestamp: -1 });

// Virtual for helpful count
reviewSchema.virtual('helpfulCount').get(function () {
    return this.helpful ? this.helpful.filter(h => h.isHelpful).length : 0;
});

reviewSchema.virtual('notHelpfulCount').get(function () {
    return this.helpful ? this.helpful.filter(h => !h.isHelpful).length : 0;
});

// Populate user and movie info by default
reviewSchema.pre(/^find/, function (next) {
    this.populate({
        path: 'userId',
        select: 'username profilePicture joinDate'
    }).populate({
        path: 'movieId',
        select: 'title posterUrl releaseYear'
    });
    next();
});

// Post-save middleware to update movie's average rating
reviewSchema.post('save', async function () {
    try {
        const Movie = mongoose.model('Movie');
        const movie = await Movie.findById(this.movieId);
        if (movie) {
            await movie.updateAverageRating();
        }
    } catch (error) {
        console.error('Error updating movie rating:', error);
    }
});

// Post-remove middleware to update movie's average rating
reviewSchema.post('remove', async function () {
    try {
        const Movie = mongoose.model('Movie');
        const movie = await Movie.findById(this.movieId);
        if (movie) {
            await movie.updateAverageRating();
        }
    } catch (error) {
        console.error('Error updating movie rating:', error);
    }
});

// Instance method to check if user found review helpful
reviewSchema.methods.isHelpfulByUser = function (userId) {
    if (!this.helpful || !userId) return null;
    const helpfulEntry = this.helpful.find(h => h.userId.toString() === userId.toString());
    return helpfulEntry ? helpfulEntry.isHelpful : null;
};

// Instance method to toggle helpful status
reviewSchema.methods.toggleHelpful = async function (userId, isHelpful) {
    if (!this.helpful) {
        this.helpful = [];
    }

    const existingIndex = this.helpful.findIndex(h => h.userId.toString() === userId.toString());

    if (existingIndex > -1) {
        // Update existing entry
        if (this.helpful[existingIndex].isHelpful === isHelpful) {
            // Remove if same action
            this.helpful.splice(existingIndex, 1);
        } else {
            // Update to opposite action
            this.helpful[existingIndex].isHelpful = isHelpful;
        }
    } else {
        // Add new entry
        this.helpful.push({ userId, isHelpful });
    }

    await this.save();
    return this;
};

// Static method to get reviews with filters
reviewSchema.statics.getReviewsWithFilters = function (filters = {}, options = {}) {
    const { page = 1, limit = 10, sort = { createdAt: -1 } } = options;
    const query = {};

    // Apply filters
    if (filters.movieId) {
        query.movieId = filters.movieId;
    }
    if (filters.userId) {
        query.userId = filters.userId;
    }
    if (filters.rating) {
        query.rating = filters.rating;
    }
    if (filters.minRating) {
        query.rating = { $gte: filters.minRating };
    }
    if (filters.spoilerAlert !== undefined) {
        query.spoilerAlert = filters.spoilerAlert;
    }

    return this.find(query)
        .sort(sort)
        .limit(limit * 1)
        .skip((page - 1) * limit);
};

// Static method to get user's review for a movie
reviewSchema.statics.getUserReviewForMovie = function (userId, movieId) {
    return this.findOne({ userId, movieId });
};

// Static method to get recent reviews
reviewSchema.statics.getRecentReviews = function (limit = 10) {
    return this.find({})
        .sort({ createdAt: -1 })
        .limit(limit);
};

// module.exports = mongoose.model('Review', reviewSchema);
// // ✅ Fix: prevent OverwriteModelError
const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);

module.exports = Review;
