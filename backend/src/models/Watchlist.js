const mongoose = require('mongoose');

const watchlistSchema = new mongoose.Schema({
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
    dateAdded: {
        type: Date,
        default: Date.now
    },
    // Additional watchlist features
    priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    },
    watchStatus: {
        type: String,
        enum: ['want_to_watch', 'watching', 'watched', 'on_hold', 'dropped'],
        default: 'want_to_watch'
    },
    personalNotes: {
        type: String,
        maxlength: [500, 'Personal notes cannot exceed 500 characters'],
        trim: true
    },
    dateWatched: {
        type: Date,
        default: null
    },
    personalRating: {
        type: Number,
        min: [1, 'Personal rating must be at least 1'],
        max: [5, 'Personal rating cannot exceed 5'],
        default: null
    },
    remindMe: {
        type: Boolean,
        default: false
    },
    reminderDate: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// Compound index to ensure one entry per user per movie
watchlistSchema.index({ userId: 1, movieId: 1 }, { unique: true });

// Indexes for better performance
watchlistSchema.index({ userId: 1, dateAdded: -1 });
watchlistSchema.index({ userId: 1, priority: 1 });
watchlistSchema.index({ userId: 1, watchStatus: 1 });
watchlistSchema.index({ dateAdded: -1 });
watchlistSchema.index({ reminderDate: 1 });

// Populate movie info by default
watchlistSchema.pre(/^find/, function (next) {
    this.populate({
        path: 'movieId',
        select: 'title posterUrl releaseYear genre director averageRating'
    }).populate({
        path: 'userId',
        select: 'username profilePicture'
    });
    next();
});

// Instance method to mark as watched
watchlistSchema.methods.markAsWatched = async function (personalRating = null) {
    this.watchStatus = 'watched';
    this.dateWatched = new Date();
    if (personalRating && personalRating >= 1 && personalRating <= 5) {
        this.personalRating = personalRating;
    }
    await this.save();
    return this;
};

// Instance method to update watch status
watchlistSchema.methods.updateWatchStatus = async function (status, additionalData = {}) {
    const validStatuses = ['want_to_watch', 'watching', 'watched', 'on_hold', 'dropped'];

    if (!validStatuses.includes(status)) {
        throw new Error('Invalid watch status');
    }

    this.watchStatus = status;

    // Handle status-specific updates
    if (status === 'watched') {
        this.dateWatched = additionalData.dateWatched || new Date();
        if (additionalData.personalRating) {
            this.personalRating = additionalData.personalRating;
        }
    } else if (status === 'want_to_watch') {
        this.dateWatched = null;
        this.personalRating = null;
    }

    await this.save();
    return this;
};

// Static method to get user's watchlist with filters
watchlistSchema.statics.getUserWatchlist = function (userId, filters = {}, options = {}) {
    const { page = 1, limit = 10, sort = { dateAdded: -1 } } = options;
    const query = { userId };

    // Apply filters
    if (filters.watchStatus) {
        query.watchStatus = filters.watchStatus;
    }
    if (filters.priority) {
        query.priority = filters.priority;
    }
    if (filters.genre) {
        // This will be filtered after population
    }

    let queryBuilder = this.find(query)
        .sort(sort)
        .limit(limit * 1)
        .skip((page - 1) * limit);

    return queryBuilder;
};

// Static method to check if movie is in user's watchlist
watchlistSchema.statics.isInWatchlist = async function (userId, movieId) {
    const entry = await this.findOne({ userId, movieId });
    return !!entry;
};

// Static method to get watchlist statistics for user
watchlistSchema.statics.getWatchlistStats = async function (userId) {
    const stats = await this.aggregate([
        { $match: { userId: mongoose.Types.ObjectId(userId) } },
        {
            $group: {
                _id: '$watchStatus',
                count: { $sum: 1 }
            }
        }
    ]);

    const result = {
        want_to_watch: 0,
        watching: 0,
        watched: 0,
        on_hold: 0,
        dropped: 0,
        total: 0
    };

    stats.forEach(stat => {
        result[stat._id] = stat.count;
        result.total += stat.count;
    });

    // Get average personal rating for watched movies
    const ratingStats = await this.aggregate([
        {
            $match: {
                userId: mongoose.Types.ObjectId(userId),
                watchStatus: 'watched',
                personalRating: { $exists: true, $ne: null }
            }
        },
        {
            $group: {
                _id: null,
                avgRating: { $avg: '$personalRating' },
                ratedMovies: { $sum: 1 }
            }
        }
    ]);

    if (ratingStats.length > 0) {
        result.avgPersonalRating = Math.round(ratingStats[0].avgRating * 10) / 10;
        result.ratedMovies = ratingStats[0].ratedMovies;
    } else {
        result.avgPersonalRating = 0;
        result.ratedMovies = 0;
    }

    return result;
};

// Static method to get movies due for reminder
watchlistSchema.statics.getMoviesDueForReminder = function () {
    const now = new Date();
    return this.find({
        remindMe: true,
        reminderDate: { $lte: now },
        watchStatus: { $ne: 'watched' }
    });
};

// Static method to bulk update watch status
watchlistSchema.statics.bulkUpdateWatchStatus = async function (userId, movieIds, status) {
    return await this.updateMany(
        { userId, movieId: { $in: movieIds } },
        {
            watchStatus: status,
            ...(status === 'watched' && { dateWatched: new Date() })
        }
    );
};

// module.exports = mongoose.model('Watchlist', watchlistSchema);
// ✅ Prevent OverwriteModelError
const Watchlist = mongoose.models.Watchlist || mongoose.model('Watchlist', watchlistSchema);

module.exports = Watchlist;