const mongoose = require('mongoose');
const config = require('./config');

// Connection state tracking
let isConnected = false;
let connectionRetries = 0;
const MAX_RETRIES = 5;
const RETRY_DELAY = 5000; // 5 seconds

// Connection options optimized for production
const connectionOptions = {
    ...config.database.options,
    useNewUrlParser: true,
    useUnifiedTopology: true,
    autoIndex: config.server.env !== 'production', // Disable in production for performance
    autoCreate: true
};

/**
 * Connect to MongoDB database
 * @returns {Promise<mongoose.Connection>} Mongoose connection object
 */
const connectDB = async () => {
    try {
        // Check if already connected
        if (isConnected && mongoose.connection.readyState === 1) {
            console.log('📦 Database already connected');
            return mongoose.connection;
        }

        console.log('🔄 Connecting to MongoDB...');
        console.log(`📍 Database URI: ${config.database.uri.replace(/\/\/[^@]*@/, '//***:***@')}`); // Hide credentials in logs

        // Connect to MongoDB
        const connection = await mongoose.connect(config.database.uri, connectionOptions);

        isConnected = true;
        connectionRetries = 0;

        console.log(`✅ MongoDB Connected Successfully!`);
        console.log(`📊 Database: ${connection.connection.name}`);
        console.log(`🌐 Host: ${connection.connection.host}:${connection.connection.port}`);

        return connection.connection;

    } catch (error) {
        console.error('❌ MongoDB connection error:', error.message);

        // Retry logic
        if (connectionRetries < MAX_RETRIES) {
            connectionRetries++;
            console.log(`🔄 Retrying connection (${connectionRetries}/${MAX_RETRIES}) in ${RETRY_DELAY / 1000} seconds...`);

            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
            return await connectDB();
        } else {
            console.error(`💥 Failed to connect to MongoDB after ${MAX_RETRIES} attempts`);
            process.exit(1);
        }
    }
};

/**
 * Disconnect from MongoDB database
 * @returns {Promise<void>}
 */
const disconnectDB = async () => {
    try {
        if (isConnected) {
            await mongoose.disconnect();
            isConnected = false;
            console.log('🔌 MongoDB disconnected successfully');
        }
    } catch (error) {
        console.error('❌ Error disconnecting from MongoDB:', error.message);
    }
};

/**
 * Get current connection status
 * @returns {Object} Connection status information
 */
const getConnectionStatus = () => {
    const state = mongoose.connection.readyState;
    const states = {
        0: 'disconnected',
        1: 'connected',
        2: 'connecting',
        3: 'disconnecting'
    };

    return {
        state: states[state] || 'unknown',
        isConnected: state === 1,
        host: mongoose.connection.host,
        port: mongoose.connection.port,
        name: mongoose.connection.name
    };
};

/**
 * Health check for database connection
 * @returns {Promise<Object>} Health status
 */
const healthCheck = async () => {
    try {
        if (!isConnected) {
            throw new Error('Database not connected');
        }

        // Simple ping to check if database is responsive
        await mongoose.connection.db.admin().ping();

        const status = getConnectionStatus();
        const dbStats = await mongoose.connection.db.stats();

        return {
            status: 'healthy',
            connection: status,
            database: {
                collections: dbStats.collections,
                dataSize: dbStats.dataSize,
                storageSize: dbStats.storageSize,
                indexes: dbStats.indexes
            },
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        return {
            status: 'unhealthy',
            error: error.message,
            timestamp: new Date().toISOString()
        };
    }
};

// Connection event listeners
mongoose.connection.on('connected', () => {
    console.log('🎯 Mongoose connected to MongoDB');
    isConnected = true;
});

mongoose.connection.on('error', (error) => {
    console.error('🚨 Mongoose connection error:', error);
    isConnected = false;
});

mongoose.connection.on('disconnected', () => {
    console.log('🔌 Mongoose disconnected from MongoDB');
    isConnected = false;

    // Auto-reconnect in non-production environments
    if (config.server.env !== 'production') {
        console.log('🔄 Attempting to reconnect to MongoDB...');
        setTimeout(connectDB, RETRY_DELAY);
    }
});

mongoose.connection.on('reconnected', () => {
    console.log('🔄 Mongoose reconnected to MongoDB');
    isConnected = true;
});

// Handle application termination
process.on('SIGINT', async () => {
    console.log('\n🛑 Received SIGINT signal, closing MongoDB connection...');
    await disconnectDB();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🛑 Received SIGTERM signal, closing MongoDB connection...');
    await disconnectDB();
    process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', async (error) => {
    console.error('💥 Uncaught Exception:', error);
    await disconnectDB();
    process.exit(1);
});

process.on('unhandledRejection', async (reason, promise) => {
    console.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
    await disconnectDB();
    process.exit(1);
});

/**
 * Initialize database indexes for better performance
 * Note: This should only be run in development or during deployment
 */
const createIndexes = async () => {
    try {
        if (!isConnected) {
            throw new Error('Database not connected');
        }

        console.log('🔍 Creating database indexes...');

        // Import models to trigger index creation
        require('../models/Movie');
        require('../models/User');
        require('../models/Review');
        require('../models/Watchlist');

        // Ensure indexes are created
        await mongoose.connection.syncIndexes();

        console.log('✅ Database indexes created successfully');

    } catch (error) {
        console.error('❌ Error creating indexes:', error.message);
        throw error;
    }
};

/**
 * Drop all collections (useful for testing)
 * WARNING: This will delete all data!
 */
const dropDatabase = async () => {
    try {
        if (!isConnected) {
            throw new Error('Database not connected');
        }

        if (config.server.env === 'production') {
            throw new Error('Cannot drop database in production environment');
        }

        console.log('🗑️  Dropping database...');
        await mongoose.connection.dropDatabase();
        console.log('✅ Database dropped successfully');

    } catch (error) {
        console.error('❌ Error dropping database:', error.message);
        throw error;
    }
};

/**
 * Seed database with initial data (for development/testing)
 */
const seedDatabase = async () => {
    try {
        if (!isConnected) {
            throw new Error('Database not connected');
        }

        // Import models
        const { Movie, User } = require('../models');

        console.log('🌱 Seeding database with initial data...');

        // Create admin user if doesn't exist
        const adminUser = await User.findOne({ email: 'admin@moviereview.com' });
        if (!adminUser) {
            await User.create({
                username: 'admin',
                email: 'admin@moviereview.com',
                password: 'admin123456',
                role: 'admin'
            });
            console.log('👤 Admin user created');
        }

        // Add some sample movies if collection is empty
        const movieCount = await Movie.countDocuments();
        if (movieCount === 0) {
            const sampleMovies = [
                {
                    title: 'The Shawshank Redemption',
                    genre: ['Drama'],
                    releaseYear: 1994,
                    director: 'Frank Darabont',
                    cast: [
                        { name: 'Tim Robbins', character: 'Andy Dufresne' },
                        { name: 'Morgan Freeman', character: 'Ellis Boyd "Red" Redding' }
                    ],
                    synopsis: 'Two imprisoned men bond over a number of years, finding solace and eventual redemption through acts of common decency.',
                    posterUrl: 'https://example.com/shawshank.jpg'
                },
                {
                    title: 'The Godfather',
                    genre: ['Crime', 'Drama'],
                    releaseYear: 1972,
                    director: 'Francis Ford Coppola',
                    cast: [
                        { name: 'Marlon Brando', character: 'Don Vito Corleone' },
                        { name: 'Al Pacino', character: 'Michael Corleone' }
                    ],
                    synopsis: 'The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.',
                    posterUrl: 'https://example.com/godfather.jpg'
                }
            ];

            await Movie.insertMany(sampleMovies);
            console.log('🎬 Sample movies created');
        }

        console.log('✅ Database seeded successfully');

    } catch (error) {
        console.error('❌ Error seeding database:', error.message);
        throw error;
    }
};

module.exports = {
    connectDB,
    disconnectDB,
    getConnectionStatus,
    healthCheck,
    createIndexes,
    dropDatabase,
    seedDatabase,
    isConnected: () => isConnected
};
