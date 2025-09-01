// frontend/src/store/store.js
import { configureStore } from '@reduxjs/toolkit';
import {
    persistStore,
    persistReducer,
    FLUSH,
    REHYDRATE,
    PAUSE,
    PERSIST,
    PURGE,
    REGISTER,
} from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { combineReducers } from '@reduxjs/toolkit';

// Import reducers
import authReducer from './authSlice';
import movieReducer from './movieSlice';

// Persistence configuration
const persistConfig = {
    key: 'root',
    version: 1,
    storage,
    // Only persist certain parts of the state
    whitelist: ['auth'], // Only persist auth state
    // Blacklist can be used to exclude certain reducers
    // blacklist: ['movies'] // Don't persist movies state (for performance)
};

// Auth persistence configuration (more specific)
const authPersistConfig = {
    key: 'auth',
    storage,
    // Only persist essential auth data
    whitelist: [
        'user',
        'token',
        'refreshToken',
        'isAuthenticated',
        'preferences'
    ],
    // Don't persist loading states and errors
    blacklist: [
        'loading',
        'loginLoading',
        'registerLoading',
        'profileUpdateLoading',
        'error',
        'loginError',
        'registerError',
        'profileUpdateError'
    ]
};

// Movies persistence configuration (minimal)
const moviesPersistConfig = {
    key: 'movies',
    storage,
    // Only persist essential movie data
    whitelist: [
        'genres',
        'preferences',
        'viewMode'
    ],
    // Don't persist large data sets and loading states
    blacklist: [
        'movies',
        'featuredMovies',
        'trendingMovies',
        'currentMovie',
        'currentMovieReviews',
        'moviesCache',
        'reviewsCache',
        'loading',
        'moviesLoading',
        'featuredMoviesLoading',
        'trendingMoviesLoading',
        'currentMovieLoading',
        'reviewsLoading',
        'genresLoading',
        'searchLoading',
        'addReviewLoading',
        'updateReviewLoading',
        'deleteReviewLoading',
        'addMovieLoading',
        'error',
        'moviesError',
        'featuredMoviesError',
        'trendingMoviesError',
        'currentMovieError',
        'reviewsError',
        'genresError',
        'searchError',
        'addReviewError',
        'updateReviewError',
        'deleteReviewError',
        'addMovieError'
    ]
};

// Combine reducers
const rootReducer = combineReducers({
    auth: persistReducer(authPersistConfig, authReducer),
    movies: persistReducer(moviesPersistConfig, movieReducer),
});

// Create persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// Custom middleware for handling API errors and token refresh
const apiErrorMiddleware = (store) => (next) => (action) => {
    // Handle API errors that indicate token expiration
    if (action.type.endsWith('/rejected')) {
        const error = action.payload;

        // Check if error is related to authentication
        if (typeof error === 'string' &&
            (error.includes('401') ||
                error.includes('unauthorized') ||
                error.includes('token') ||
                error.includes('authentication'))) {

            // Import here to avoid circular dependency
            import('./authSlice').then(({ refreshTokenAsync, forceLogout }) => {
                const state = store.getState();

                // Try to refresh token if we have a refresh token
                if (state.auth.refreshToken && state.auth.isAuthenticated) {
                    store.dispatch(refreshTokenAsync());
                } else {
                    // Force logout if no refresh token available
                    store.dispatch(forceLogout());
                }
            });
        }
    }

    return next(action);
};

// Custom middleware for updating last activity
const activityMiddleware = (store) => (next) => (action) => {
    // Update last activity for user actions
    const userActionTypes = [
        'auth/login/fulfilled',
        'movies/addMovieReview/fulfilled',
        'movies/updateMovieReview/fulfilled',
        'movies/fetchMovieById/fulfilled',
        'auth/updateProfile/fulfilled'
    ];

    if (userActionTypes.some(type => action.type === type)) {
        // Import here to avoid circular dependency
        import('./authSlice').then(({ updateLastActivity }) => {
            store.dispatch(updateLastActivity());
        });
    }

    return next(action);
};

// Configure the store
const store = configureStore({
    reducer: persistedReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                // Ignore redux-persist actions
                ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
                // Ignore non-serializable values in these paths
                ignoredPaths: ['register', 'rehydrate'],
            },
            // Enable in development, disable in production for performance
            immutableCheck: process.env.NODE_ENV === 'development',
            thunk: {
                extraArgument: {
                    // Extra argument for thunks (can include API clients, etc.)
                }
            }
        })
            .concat(apiErrorMiddleware)
            .concat(activityMiddleware),

    // Enable Redux DevTools in development
    devTools: process.env.NODE_ENV === 'development',

    // Preloaded state (if needed)
    preloadedState: undefined,
});

// Create persistor
export const persistor = persistStore(store);

// Enhanced store with additional utilities
export const storeUtils = {
    // Get current state
    getState: () => store.getState(),

    // Subscribe to store changes
    subscribe: (listener) => store.subscribe(listener),

    // Reset store to initial state
    resetStore: () => {
        persistor.purge();
        // Reload the page to reset everything
        if (typeof window !== 'undefined') {
            window.location.reload();
        }
    },

    // Clear auth data
    clearAuth: () => {
        import('./authSlice').then(({ forceLogout }) => {
            store.dispatch(forceLogout());
        });
    },

    // Clear movie data
    clearMovies: () => {
        import('./movieSlice').then(({ clearCache }) => {
            store.dispatch(clearCache());
        });
    },

    // Check if user is authenticated
    isAuthenticated: () => {
        const state = store.getState();
        return state.auth.isAuthenticated;
    },

    // Get current user
    getCurrentUser: () => {
        const state = store.getState();
        return state.auth.user;
    },

    // Get auth token
    getToken: () => {
        const state = store.getState();
        return state.auth.token;
    }
};

// Export store type for TypeScript (if using TypeScript)
// export type RootState = ReturnType<typeof store.getState>;
// export type AppDispatch = typeof store.dispatch;

// // Infer the `RootState` and `AppDispatch` types from the store itself
// export type AppStore = typeof store;

// Store event listeners for debugging (development only)
if (process.env.NODE_ENV === 'development') {
    // Log store changes
    store.subscribe(() => {
        const state = store.getState();
        console.group('🏪 Store State Updated');
        console.log('Auth State:', {
            isAuthenticated: state.auth.isAuthenticated,
            user: state.auth.user?.username || 'Not logged in',
            loading: state.auth.loading,
            error: state.auth.error
        });
        console.log('Movies State:', {
            totalMovies: state.movies.totalMovies,
            currentMovie: state.movies.currentMovie?.title || 'None',
            loading: state.movies.loading,
            error: state.movies.error
        });
        console.groupEnd();
    });

    // Expose store to window for debugging
    if (typeof window !== 'undefined') {
        window.__REDUX_STORE__ = store;
        window.__REDUX_PERSISTOR__ = persistor;
    }
}

// Auto-initialize auth check on store creation
store.dispatch(async (dispatch, getState) => {
    const { checkAuthAsync } = await import('./authSlice');
    dispatch(checkAuthAsync());
});

// Session management - auto-logout after inactivity
let sessionTimer;
const SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

const resetSessionTimer = () => {
    if (sessionTimer) {
        clearTimeout(sessionTimer);
    }

    sessionTimer = setTimeout(() => {
        const state = store.getState();
        if (state.auth.isAuthenticated) {
            console.warn('Session expired due to inactivity');
            storeUtils.clearAuth();
        }
    }, SESSION_TIMEOUT);
};

// Set up session management
if (typeof window !== 'undefined') {
    // Reset timer on user activity
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(event => {
        window.addEventListener(event, resetSessionTimer, { passive: true });
    });

    // Start timer
    resetSessionTimer();

    // Listen for storage changes (for multi-tab sync)
    window.addEventListener('storage', (e) => {
        if (e.key === 'persist:auth' || e.key === 'persist:root') {
            // Sync auth state across tabs
            store.dispatch(async (dispatch) => {
                const { checkAuthAsync } = await import('./authSlice');
                dispatch(checkAuthAsync());
            });
        }
    });
}

// Helper hooks for use with React-Redux
export const useAppDispatch = () => {
    if (typeof window === 'undefined') return null;
    const { useDispatch } = require('react-redux');
    return useDispatch();
};

export const useAppSelector = (selector) => {
    if (typeof window === 'undefined') return null;
    const { useSelector } = require('react-redux');
    return useSelector(selector);
};

// Performance monitoring (development only)
if (process.env.NODE_ENV === 'development') {
    let actionCount = 0;
    let startTime = Date.now();

    store.subscribe(() => {
        actionCount++;

        // Log performance metrics every 100 actions
        if (actionCount % 100 === 0) {
            const duration = Date.now() - startTime;
            console.log(`📊 Performance: ${actionCount} actions in ${duration}ms`);
        }
    });
}

// Export the configured store as default
export default store;
