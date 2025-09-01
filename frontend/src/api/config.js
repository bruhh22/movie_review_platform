// frontend/src/api/config.js
// Shared axios configuration

import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000/api';

// Create axios instance with default config
export const apiClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000, // 10 second timeout
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('authToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        console.error('Request interceptor error:', error);
        return Promise.reject(error);
    }
);

// Response interceptor for global error handling
apiClient.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        // Handle common HTTP errors
        if (error.response) {
            const { status, data } = error.response;

            switch (status) {
                case 401:
                    // Unauthorized - clear auth data and redirect to login
                    localStorage.removeItem('authToken');
                    localStorage.removeItem('userData');
                    if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
                        window.location.href = '/login';
                    }
                    break;

                case 403:
                    // Forbidden - user doesn't have permission
                    console.error('Access forbidden:', data?.message || 'You do not have permission to perform this action');
                    break;

                case 404:
                    // Not found
                    console.error('Resource not found:', data?.message || 'The requested resource was not found');
                    break;

                case 422:
                    // Validation error
                    console.error('Validation error:', data?.message || 'Invalid data provided');
                    break;

                case 429:
                    // Rate limit exceeded
                    console.error('Rate limit exceeded:', data?.message || 'Too many requests, please try again later');
                    break;

                case 500:
                    // Server error
                    console.error('Server error:', data?.message || 'Internal server error');
                    break;

                default:
                    console.error('API error:', data?.message || 'An unexpected error occurred');
            }
        } else if (error.request) {
            // Network error
            console.error('Network error:', 'Unable to connect to the server');
        } else {
            // Other error
            console.error('Error:', error.message);
        }

        return Promise.reject(error);
    }
);

// Helper function for handling API responses
export const handleApiResponse = (response) => {
    return {
        success: true,
        data: response.data,
        message: response.data?.message || 'Operation successful',
    };
};

// Helper function for handling API errors
export const handleApiError = (error) => {
    return {
        success: false,
        message: error.response?.data?.message || error.message || 'An error occurred',
        error: error.response?.data || error.message,
        status: error.response?.status,
    };
};

// API endpoints constants
export const API_ENDPOINTS = {
    // Auth endpoints
    AUTH: {
        LOGIN: '/auth/login',
        REGISTER: '/auth/register',
        LOGOUT: '/auth/logout',
        ME: '/auth/me',
        REFRESH: '/auth/refresh',
    },

    // Movie endpoints
    MOVIES: {
        BASE: '/movies',
        FEATURED: '/movies/featured',
        TRENDING: '/movies/trending',
        GENRES: '/movies/genres',
        SEARCH: '/movies/search',
        BY_ID: (id) => `/movies/${id}`,
        REVIEWS: (id) => `/movies/${id}/reviews`,
        CAN_REVIEW: (id) => `/movies/${id}/can-review`,
    },

    // User endpoints
    USERS: {
        BASE: '/users',
        BY_ID: (id) => `/users/${id}`,
        PROFILE_PICTURE: (id) => `/users/${id}/profile-picture`,
        PASSWORD: (id) => `/users/${id}/password`,
        WATCHLIST: (id) => `/users/${id}/watchlist`,
        WATCHLIST_ITEM: (userId, movieId) => `/users/${userId}/watchlist/${movieId}`,
        REVIEWS: (id) => `/users/${id}/reviews`,
        STATS: (id) => `/users/${id}/stats`,
    },

    // Review endpoints
    REVIEWS: {
        BASE: '/reviews',
        BY_ID: (id) => `/reviews/${id}`,
        RECENT: '/reviews/recent',
        TOP_RATED: '/reviews/top-rated',
        SEARCH: '/reviews/search',
        FOLLOWING: '/reviews/following',
        RECOMMENDATIONS: '/reviews/recommendations',
        HELPFUL: (id) => `/reviews/${id}/helpful`,
        REPORT: (id) => `/reviews/${id}/report`,
    },
};

export default apiClient;
