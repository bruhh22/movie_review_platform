const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Username is required'],
        unique: true,
        trim: true,
        minlength: [3, 'Username must be at least 3 characters long'],
        maxlength: [30, 'Username cannot exceed 30 characters'],
        match: [/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters long'],
        select: false // Don't include password in queries by default
    },
    profilePicture: {
        type: String,
        default: null,
        validate: {
            validator: function (v) {
                // Basic URL validation
                return !v || /^https?:\/\/.+/.test(v);
            },
            message: 'Please provide a valid URL for profile picture'
        }
    },
    joinDate: {
        type: Date,
        default: Date.now
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    isActive: {
        type: Boolean,
        default: true
    },
    bio: {
        type: String,
        maxlength: [500, 'Bio cannot exceed 500 characters'],
        trim: true
    },
    favoriteGenres: [{
        type: String,
        enum: [
            'Action', 'Adventure', 'Animation', 'Biography', 'Comedy',
            'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy',
            'History', 'Horror', 'Music', 'Mystery', 'Romance',
            'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'
        ]
    }],
    // Social features
    followers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    following: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, {
    timestamps: true
});

// Indexes
userSchema.index({ username: 1 });
userSchema.index({ email: 1 });
userSchema.index({ joinDate: -1 });

// Virtuals
userSchema.virtual('reviews', {
    ref: 'Review',
    localField: '_id',
    foreignField: 'userId'
});

userSchema.virtual('watchlist', {
    ref: 'Watchlist',
    localField: '_id',
    foreignField: 'userId'
});

userSchema.virtual('reviewCount', {
    ref: 'Review',
    localField: '_id',
    foreignField: 'userId',
    count: true
});

userSchema.virtual('watchlistCount', {
    ref: 'Watchlist',
    localField: '_id',
    foreignField: 'userId',
    count: true
});

// Pre-save middleware to hash password
userSchema.pre('save', async function (next) {
    // Only run if password is modified
    if (!this.isModified('password')) return next();

    try {
        // Hash password with cost of 12
        const salt = await bcrypt.genSalt(12);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Instance method to check password
userSchema.methods.comparePassword = async function (candidatePassword) {
    if (!this.password) return false;
    return await bcrypt.compare(candidatePassword, this.password);
};

// Instance method to generate JWT
userSchema.methods.generateAuthToken = function () {
    return jwt.sign(
        {
            id: this._id,
            username: this.username,
            email: this.email,
            role: this.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || '7d'
        }
    );
};

// Instance method to get public profile
userSchema.methods.toPublicJSON = function () {
    const user = this.toObject();
    delete user.password;
    delete user.__v;
    return user;
};

// Static method to find user by credentials
userSchema.statics.findByCredentials = async function (email, password) {
    const user = await this.findOne({ email, isActive: true }).select('+password');

    if (!user) {
        throw new Error('Invalid login credentials');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
        throw new Error('Invalid login credentials');
    }

    return user;
};

// Static method to get user stats
userSchema.statics.getUserStats = async function (userId) {
    const Review = mongoose.model('Review');
    const Watchlist = mongoose.model('Watchlist');

    const [reviewStats, watchlistCount] = await Promise.all([
        Review.aggregate([
            { $match: { userId: mongoose.Types.ObjectId(userId) } },
            {
                $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    avgRating: { $avg: '$rating' }
                }
            }
        ]),
        Watchlist.countDocuments({ userId })
    ]);

    return {
        totalReviews: reviewStats[0]?.totalReviews || 0,
        avgRating: reviewStats[0]?.avgRating || 0,
        watchlistCount
    };
};

// module.exports = mongoose.model('User', userSchema);
// ✅ Prevent OverwriteModelError
const User = mongoose.models.User || mongoose.model('User', userSchema);

module.exports = User;