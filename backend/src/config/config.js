const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../../.env') });

// Validate required environment variables
const requiredEnvVars = [
    'NODE_ENV',
    'PORT',
    'MONGODB_URI',
    'JWT_SECRET'
];

// Check for missing environment variables
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
    console.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
    console.error('Please check your .env file and ensure all required variables are set.');
    process.exit(1);
}

// Configuration object
const config = {
    // Server Configuration
    server: {
        port: process.env.PORT || 5000,
        env: process.env.NODE_ENV || 'development',
        host: process.env.HOST || 'localhost'
    },

    // Database Configuration
    database: {
        uri: process.env.MONGODB_URI,
        name: process.env.DB_NAME || 'movie_review_platform',
        options: {
            // Mongoose connection options for better performance and reliability
            maxPoolSize: parseInt(process.env.DB_MAX_POOL_SIZE) || 10,
            serverSelectionTimeoutMS: parseInt(process.env.DB_SERVER_SELECTION_TIMEOUT) || 5000,
            socketTimeoutMS: parseInt(process.env.DB_SOCKET_TIMEOUT) || 45000,
            bufferMaxEntries: parseInt(process.env.DB_BUFFER_MAX_ENTRIES) || 0,
            bufferCommands: process.env.DB_BUFFER_COMMANDS === 'true',
        }
    },

    // JWT Configuration
    jwt: {
        secret: process.env.JWT_SECRET,
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        refreshSecret: process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
        issuer: process.env.JWT_ISSUER || 'movie-review-platform',
        audience: process.env.JWT_AUDIENCE || 'movie-review-platform-users'
    },

    // Security Configuration
    security: {
        bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12,
        rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW) || 15 * 60 * 1000, // 15 minutes
        rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX) || 100, // requests per window
        corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
        sessionSecret: process.env.SESSION_SECRET || 'fallback-session-secret'
    },

    // File Upload Configuration
    upload: {
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB
        allowedImageTypes: (process.env.ALLOWED_IMAGE_TYPES || 'image/jpeg,image/png,image/gif').split(','),
        uploadPath: process.env.UPLOAD_PATH || 'uploads/',
        profilePicturePath: process.env.PROFILE_PICTURE_PATH || 'uploads/profiles/',
        moviePosterPath: process.env.MOVIE_POSTER_PATH || 'uploads/posters/'
    },

    // External API Configuration (Optional - for movie data integration)
    externalApis: {
        tmdb: {
            apiKey: process.env.TMDB_API_KEY,
            baseUrl: process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3',
            imageBaseUrl: process.env.TMDB_IMAGE_BASE_URL || 'https://image.tmdb.org/t/p/w500'
        },
        omdb: {
            apiKey: process.env.OMDB_API_KEY,
            baseUrl: process.env.OMDB_BASE_URL || 'http://www.omdbapi.com'
        }
    },

    // Email Configuration (for notifications, password reset, etc.)
    email: {
        service: process.env.EMAIL_SERVICE || 'gmail',
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: process.env.EMAIL_SECURE === 'true',
        user: process.env.EMAIL_USER,
        password: process.env.EMAIL_PASSWORD,
        from: process.env.EMAIL_FROM || 'noreply@moviereview.com'
    },

    // Pagination Configuration
    pagination: {
        defaultLimit: parseInt(process.env.DEFAULT_PAGE_LIMIT) || 10,
        maxLimit: parseInt(process.env.MAX_PAGE_LIMIT) || 100,
        defaultPage: parseInt(process.env.DEFAULT_PAGE) || 1
    },

    // Cache Configuration (Redis if needed)
    cache: {
        enabled: process.env.CACHE_ENABLED === 'true',
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD,
        ttl: parseInt(process.env.CACHE_TTL) || 3600 // 1 hour
    },

    // Logging Configuration
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        file: process.env.LOG_FILE || 'logs/app.log',
        maxFiles: parseInt(process.env.LOG_MAX_FILES) || 5,
        maxSize: process.env.LOG_MAX_SIZE || '10m'
    },

    // Feature Flags
    features: {
        enableRegistration: process.env.ENABLE_REGISTRATION !== 'false',
        enableSocialLogin: process.env.ENABLE_SOCIAL_LOGIN === 'true',
        enableRecommendations: process.env.ENABLE_RECOMMENDATIONS === 'true',
        enableNotifications: process.env.ENABLE_NOTIFICATIONS === 'true',
        enableFileUpload: process.env.ENABLE_FILE_UPLOAD !== 'false',
        enableRateLimiting: process.env.ENABLE_RATE_LIMITING !== 'false'
    }
};

// Environment-specific configurations
if (config.server.env === 'production') {
    // Production-specific settings
    config.security.corsOrigin = process.env.FRONTEND_URL || 'https://your-frontend-domain.com';
    config.logging.level = 'warn';

    // Additional security in production
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        console.error('JWT_SECRET must be at least 32 characters in production!');
        process.exit(1);
    }
} else if (config.server.env === 'test') {
    // Test-specific settings
    config.database.uri = process.env.MONGODB_TEST_URI || config.database.uri + '_test';
    config.logging.level = 'error';
    config.features.enableRateLimiting = false;
}

// Helper function to get config values safely
config.get = function (path, defaultValue = null) {
    const keys = path.split('.');
    let value = this;

    for (const key of keys) {
        if (value && typeof value === 'object' && key in value) {
            value = value[key];
        } else {
            return defaultValue;
        }
    }

    return value;
};

// Helper function to check if feature is enabled
config.isFeatureEnabled = function (featureName) {
    return this.features[featureName] === true;
};

// Validation function for critical config
config.validate = function () {
    const errors = [];

    // Validate JWT secret strength
    if (this.jwt.secret.length < 32) {
        errors.push('JWT_SECRET should be at least 32 characters long');
    }

    // Validate database URI format
    if (!this.database.uri.startsWith('mongodb://') && !this.database.uri.startsWith('mongodb+srv://')) {
        errors.push('MONGODB_URI must be a valid MongoDB connection string');
    }

    // Validate port number
    if (isNaN(this.server.port) || this.server.port < 1000 || this.server.port > 65535) {
        errors.push('PORT must be a number between 1000 and 65535');
    }

    if (errors.length > 0) {
        console.error('Configuration validation errors:');
        errors.forEach(error => console.error(`- ${error}`));
        return false;
    }

    return true;
};

// Validate configuration on load
if (!config.validate()) {
    console.error('Configuration validation failed. Please check your environment variables.');
    process.exit(1);
}

module.exports = config;
