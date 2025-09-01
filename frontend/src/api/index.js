// frontend/src/api/index.js
// Central export file for all API functions

// Movie API functions
export {
    getMovies,
    getMovieById,
    addMovie,
    updateMovie,
    deleteMovie,
    getFeaturedMovies,
    getTrendingMovies,
    getMovieGenres,
    searchMovies,
} from './movies';

// User API functions
export {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser,
    getUserProfile,
    updateUserProfile,
    changePassword,
    getUserWatchlist,
    addToWatchlist,
    removeFromWatchlist,
    checkWatchlistStatus,
    getUserReviews,
    uploadProfilePicture,
    deleteUserAccount,
    getUserStats,
} from './users';

// Review API functions
export {
    getMovieReviews,
    addMovieReview,
    getReviewById,
    updateReview,
    deleteReview,
    markReviewHelpful,
    removeHelpfulMark,
    reportReview,
    getMovieReviewStats,
    getUserReviewForMovie,
    canUserReviewMovie,
    getRecentReviews,
    getTopRatedReviews,
    searchReviews,
    getFollowingReviews,
    getReviewRecommendations,
} from './reviews';
