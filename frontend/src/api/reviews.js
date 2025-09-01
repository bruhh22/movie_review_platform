// frontend/src/api/reviews.js
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000/api';

// Create axios instance with default config
const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add request interceptor to include auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('authToken');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Add response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('authToken');
            localStorage.removeItem('userData');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

/**
 * Get reviews for a specific movie
 * @param {string|number} movieId - Movie ID
 * @param {Object} params - Query parameters
 * @param {number} [params.page] - Page number (default: 1)
 * @param {number} [params.limit] - Items per page (default: 10)
 * @param {string} [params.sortBy] - Sort by (createdAt, rating, helpful)
 * @param {string} [params.sortOrder] - Sort order (asc, desc)
 * @param {number} [params.minRating] - Filter by minimum rating
 * @param {number} [params.maxRating] - Filter by maximum rating
 */
export const getMovieReviews = async (movieId, params = {}) => {
    try {
        const response = await api.get(`/movies/${movieId}/reviews`, { params });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch reviews',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Add a new review for a movie
 * @param {string|number} movieId - Movie ID
 * @param {Object} reviewData - Review data
 * @param {number} reviewData.rating - Rating (1-5 stars)
 * @param {string} reviewData.reviewText - Review text content
 * @param {string} [reviewData.title] - Review title (optional)
 * @param {boolean} [reviewData.containsSpoilers] - Contains spoilers flag
 */
export const addMovieReview = async (movieId, reviewData) => {
    try {
        const response = await api.post(`/movies/${movieId}/reviews`, reviewData);
        return {
            success: true,
            data: response.data,
            message: 'Review submitted successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to submit review',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get a specific review by ID
 * @param {string|number} reviewId - Review ID
 */
export const getReviewById = async (reviewId) => {
    try {
        const response = await api.get(`/reviews/${reviewId}`);
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch review',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Update an existing review
 * @param {string|number} reviewId - Review ID
 * @param {Object} updateData - Updated review data
 * @param {number} [updateData.rating] - Updated rating
 * @param {string} [updateData.reviewText] - Updated review text
 * @param {string} [updateData.title] - Updated review title
 * @param {boolean} [updateData.containsSpoilers] - Updated spoilers flag
 */
export const updateReview = async (reviewId, updateData) => {
    try {
        const response = await api.put(`/reviews/${reviewId}`, updateData);
        return {
            success: true,
            data: response.data,
            message: 'Review updated successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to update review',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Delete a review
 * @param {string|number} reviewId - Review ID
 */
export const deleteReview = async (reviewId) => {
    try {
        const response = await api.delete(`/reviews/${reviewId}`);
        return {
            success: true,
            message: 'Review deleted successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to delete review',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Mark a review as helpful
 * @param {string|number} reviewId - Review ID
 */
export const markReviewHelpful = async (reviewId) => {
    try {
        const response = await api.post(`/reviews/${reviewId}/helpful`);
        return {
            success: true,
            data: response.data,
            message: 'Review marked as helpful',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to mark review as helpful',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Remove helpful mark from a review
 * @param {string|number} reviewId - Review ID
 */
export const removeHelpfulMark = async (reviewId) => {
    try {
        const response = await api.delete(`/reviews/${reviewId}/helpful`);
        return {
            success: true,
            data: response.data,
            message: 'Helpful mark removed',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to remove helpful mark',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Report a review for inappropriate content
 * @param {string|number} reviewId - Review ID
 * @param {Object} reportData - Report data
 * @param {string} reportData.reason - Reason for reporting
 * @param {string} [reportData.additionalInfo] - Additional information
 */
export const reportReview = async (reviewId, reportData) => {
    try {
        const response = await api.post(`/reviews/${reviewId}/report`, reportData);
        return {
            success: true,
            data: response.data,
            message: 'Review reported successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to report review',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get review statistics for a movie
 * @param {string|number} movieId - Movie ID
 */
export const getMovieReviewStats = async (movieId) => {
    try {
        const response = await api.get(`/movies/${movieId}/reviews/stats`);
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch review statistics',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get user's review for a specific movie (if exists)
 * @param {string|number} movieId - Movie ID
 * @param {string|number} userId - User ID
 */
export const getUserReviewForMovie = async (movieId, userId) => {
    try {
        const response = await api.get(`/movies/${movieId}/reviews/user/${userId}`);
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        if (error.response?.status === 404) {
            return {
                success: true,
                data: null, // No review found
            };
        }
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch user review',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Check if current user can review a specific movie
 * @param {string|number} movieId - Movie ID
 */
export const canUserReviewMovie = async (movieId) => {
    try {
        const response = await api.get(`/movies/${movieId}/can-review`);
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to check review permissions',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get recent reviews across all movies
 * @param {Object} params - Query parameters
 * @param {number} [params.page] - Page number
 * @param {number} [params.limit] - Items per page
 * @param {number} [params.minRating] - Filter by minimum rating
 */
export const getRecentReviews = async (params = {}) => {
    try {
        const response = await api.get('/reviews/recent', { params });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch recent reviews',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get top-rated reviews
 * @param {Object} params - Query parameters
 * @param {number} [params.page] - Page number
 * @param {number} [params.limit] - Items per page
 * @param {string} [params.timeframe] - Time frame (week, month, year, all)
 */
export const getTopRatedReviews = async (params = {}) => {
    try {
        const response = await api.get('/reviews/top-rated', { params });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch top-rated reviews',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Search reviews by content
 * @param {Object} searchParams - Search parameters
 * @param {string} searchParams.query - Search query
 * @param {string|number} [searchParams.movieId] - Filter by movie ID
 * @param {number} [searchParams.minRating] - Filter by minimum rating
 * @param {number} [searchParams.maxRating] - Filter by maximum rating
 * @param {number} [searchParams.page] - Page number
 * @param {number} [searchParams.limit] - Items per page
 */
export const searchReviews = async (searchParams) => {
    try {
        const response = await api.get('/reviews/search', { params: searchParams });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to search reviews',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get reviews from users that the current user follows (social feature)
 * @param {Object} params - Query parameters
 * @param {number} [params.page] - Page number
 * @param {number} [params.limit] - Items per page
 */
export const getFollowingReviews = async (params = {}) => {
    try {
        const response = await api.get('/reviews/following', { params });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch following reviews',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get review recommendations based on user preferences
 * @param {Object} params - Query parameters
 * @param {number} [params.limit] - Number of recommendations
 */
export const getReviewRecommendations = async (params = {}) => {
    try {
        const response = await api.get('/reviews/recommendations', { params });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch review recommendations',
            error: error.response?.data || error.message,
        };
    }
};
