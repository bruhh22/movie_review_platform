const cors = require('cors');
const config = require('../config/config');

/**
 * CORS (Cross-Origin Resource Sharing) configuration
 * Configures which origins can access the API
 */
const corsOptions = {
    // Allow requests from frontend URL
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl)
        if (!origin) return callback(null, true);

        const allowedOrigins = [
            config.security.corsOrigin,
            'http://localhost:3000', // React development server
            'http://localhost:3001', // Alternative React port
            'http://127.0.0.1:3000',
            'https://localhost:3000'
        ];

        // In production, add your deployed frontend URLs
        if (config.server.env === 'production') {
            allowedOrigins.push(
                'https://your-frontend-domain.com',
                'https://your-frontend-domain.netlify.app',
                'https://your-frontend-domain.vercel.app'
            );
        }

        if (allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            console.log('CORS blocked origin:', origin);
            callback(new Error('Not allowed by CORS policy'));
        }
    },

    // Allow credentials (cookies, authorization headers)
    credentials: true,

    // Allowed HTTP methods
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],

    // Allowed headers
    allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'X-New-Token',
        'X-Token-Refreshed'
    ],

    // Exposed headers (headers that the client can access)
    exposedHeaders: [
        'X-New-Token',
        'X-Token-Refreshed',
        'X-Total-Count',
        'X-Page-Count'
    ],

    // Preflight cache duration (24 hours)
    maxAge: 24 * 60 * 60,

    // Handle preflight requests
    preflightContinue: false,
    optionsSuccessStatus: 204
};

/**
 * Development CORS (more permissive)
 */
const devCorsOptions = {
    origin: true, // Allow all origins in development
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['*'],
    exposedHeaders: ['*']
};

// Use appropriate CORS config based on environment
const corsConfig = config.server.env === 'development' ? devCorsOptions : corsOptions;

module.exports = cors(corsConfig);