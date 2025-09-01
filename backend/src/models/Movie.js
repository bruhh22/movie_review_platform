const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Movie title is required'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },
    genre: [{
        type: String,
        required: [true, 'At least one genre is required'],
        enum: [
            'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
            'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
            'History', 'Horror', 'Music', 'Mystery', 'Romance',
            'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
        ]
    }],
    releaseYear: {
        type: Number,
        required: [true, 'Release year is required'],
        min: [1900, 'Release year must be after 1900'],
        max: [new Date().getFullYear() + 5, 'Release year cannot be too far in the future']
    },
    director: {
        type: String,
        required: [true, 'Director name is required'],
        trim: true,
        maxlength: [100, 'Director name cannot exceed 100 characters']
    },
    cast: [{
        name: {
            type: String,
            required: true,
            trim: true
        },
        character: {
            type: String,
            trim: true
        }
    }],
    synopsis: {
        type: String,
        required: [true, 'Synopsis is required'],
        trim: true,
        maxlength: [2000, 'Synopsis cannot exceed 2000 characters']
    },
    posterUrl: {
        type: String,
        trim: true,
        validate: {
            validator: function (v) {
                // Basic URL validation
                return !v || /^https?:\/\/.+/.test(v);
            },
            message: 'Please provide a valid URL for poster'
        }
    },
    averageRating: {
        type: Number,
        default: 0,
        min: [0, 'Rating cannot be negative'],
        max: [5, 'Rating cannot exceed 5']
    },
    totalRatings: {
        type: Number,
        default: 0,
        min: [0, 'Total ratings cannot be negative']
    },
    duration: {
        type: Number, // Duration in minutes
        min: [1, 'Duration must be at least 1 minute']
    },
    language: {
        type: String,
        default: 'English'
    },
    country: {
        type: String,
        default: 'USA'
    }
}, {
    timestamps: true // Adds createdAt and updatedAt
});

// Indexes for better performance
movieSchema.index({ title: 1 });
movieSchema.index({ genre: 1 });
movieSchema.index({ releaseYear: 1 });
movieSchema.index({ averageRating: -1 });
movieSchema.index({ createdAt: -1 });

// Virtual for getting reviews
movieSchema.virtual('reviews', {
    ref: 'Review',
    localField: '_id',
    foreignField: 'movieId'
});

// Virtual for getting watchlist count
movieSchema.virtual('watchlistCount', {
    ref: 'Watchlist',
    localField: '_id',
    foreignField: 'movieId',
    count: true
});

// Method to update average rating
movieSchema.methods.updateAverageRating = async function () {
    const Review = mongoose.model('Review');
    const stats = await Review.aggregate([
        { $match: { movieId: this._id } },
        {
            $group: {
                _id: null,
                avgRating: { $avg: '$rating' },
                totalRatings: { $sum: 1 }
            }
        }
    ]);

    if (stats.length > 0) {
        this.averageRating = Math.round(stats[0].avgRating * 10) / 10; // Round to 1 decimal
        this.totalRatings = stats[0].totalRatings;
    } else {
        this.averageRating = 0;
        this.totalRatings = 0;
    }

    await this.save();
};

// Static method to get movies with filters
movieSchema.statics.getMoviesWithFilters = function (filters = {}, options = {}) {
    const { page = 1, limit = 10, sort = { createdAt: -1 } } = options;
    const query = {};

    // Apply filters
    if (filters.genre) {
        query.genre = { $in: filters.genre };
    }
    if (filters.releaseYear) {
        if (filters.releaseYear.min || filters.releaseYear.max) {
            query.releaseYear = {};
            if (filters.releaseYear.min) query.releaseYear.$gte = filters.releaseYear.min;
            if (filters.releaseYear.max) query.releaseYear.$lte = filters.releaseYear.max;
        } else {
            query.releaseYear = filters.releaseYear;
        }
    }
    if (filters.minRating) {
        query.averageRating = { $gte: filters.minRating };
    }
    if (filters.search) {
        query.$or = [
            { title: { $regex: filters.search, $options: 'i' } },
            { director: { $regex: filters.search, $options: 'i' } },
            { 'cast.name': { $regex: filters.search, $options: 'i' } }
        ];
    }

    return this.find(query)
        .sort(sort)
        .limit(limit * 1)
        .skip((page - 1) * limit)
        .populate('reviews', 'rating reviewText createdAt', null, {
            sort: { createdAt: -1 },
            limit: 5
        });
};


// // ✅ Fix: prevent OverwriteModelError
const Movie = mongoose.models.Movie || mongoose.model('Movie', movieSchema);

module.exports = Movie;