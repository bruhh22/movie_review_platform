// frontend/src/api/movies.js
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
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

/**
 * Get all movies with optional pagination and filtering
 * @param {Object} params - Query parameters
 * @param {number} params.page - Page number (default: 1)
 * @param {number} params.limit - Items per page (default: 20)
 * @param {string} params.search - Search query
 * @param {string} params.genre - Filter by genre
 * @param {number} params.year - Filter by release year
 * @param {number} params.minRating - Minimum rating filter
 * @param {string} params.sortBy - Sort field (title, releaseYear, averageRating)
 * @param {string} params.sortOrder - Sort order (asc, desc)
 */
export const getMovies = async (params = {}) => {
    try {
        const response = await api.get('/movies', { params });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch movies',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get a specific movie by ID with its reviews
 * @param {string|number} movieId - Movie ID
 */
export const getMovieById = async (movieId) => {
    try {
        const response = await api.get(`/movies/${movieId}`);
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch movie',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Add a new movie (admin only)
 * @param {Object} movieData - Movie data
 * @param {string} movieData.title - Movie title
 * @param {string} movieData.genre - Movie genre
 * @param {number} movieData.releaseYear - Release year
 * @param {string} movieData.director - Director name
 * @param {Array} movieData.cast - Cast members
 * @param {string} movieData.synopsis - Movie synopsis
 * @param {string} movieData.posterUrl - Poster image URL
 * @param {number} movieData.duration - Duration in minutes
 * @param {string} movieData.language - Movie language
 * @param {string} movieData.country - Country of origin
 */
export const addMovie = async (movieData) => {
    try {
        const response = await api.post('/movies', movieData);
        return {
            success: true,
            data: response.data,
            message: 'Movie added successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to add movie',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Update an existing movie (admin only)
 * @param {string|number} movieId - Movie ID
 * @param {Object} updateData - Updated movie data
 */
export const updateMovie = async (movieId, updateData) => {
    try {
        const response = await api.put(`/movies/${movieId}`, updateData);
        return {
            success: true,
            data: response.data,
            message: 'Movie updated successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to update movie',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Delete a movie (admin only)
 * @param {string|number} movieId - Movie ID
 */
export const deleteMovie = async (movieId) => {
    try {
        const response = await api.delete(`/movies/${movieId}`);
        return {
            success: true,
            message: 'Movie deleted successfully',
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to delete movie',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get featured movies for homepage
 * @param {number} limit - Number of featured movies (default: 10)
 */
export const getFeaturedMovies = async (limit = 10) => {
    try {
        const response = await api.get('/movies/featured', {
            params: { limit }
        });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch featured movies',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get trending movies
 * @param {number} limit - Number of trending movies (default: 10)
 */
export const getTrendingMovies = async (limit = 10) => {
    try {
        const response = await api.get('/movies/trending', {
            params: { limit }
        });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch trending movies',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Get movie genres for filtering
 */
export const getMovieGenres = async () => {
    try {
        const response = await api.get('/movies/genres');
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Failed to fetch genres',
            error: error.response?.data || error.message,
        };
    }
};

/**
 * Search movies with advanced filters
 * @param {Object} searchParams - Search parameters
 */
export const searchMovies = async (searchParams) => {
    try {
        const response = await api.get('/movies/search', {
            params: searchParams
        });
        return {
            success: true,
            data: response.data,
        };
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || 'Search failed',
            error: error.response?.data || error.message,
        };
    }
};
