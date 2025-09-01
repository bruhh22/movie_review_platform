// frontend/src/store/index.js
// Central export file for Redux store

export { default as store, persistor, storeUtils } from './store';
export { default as authSlice } from './authSlice';
export { default as movieSlice } from './movieSlice';

// Export all auth actions
export {
  loginAsync,
  registerAsync,
  logoutAsync,
  updateProfileAsync,
  refreshTokenAsync,
  checkAuthAsync,
  clearError as clearAuthError,
  clearLoginError,
  clearRegisterError,
  updateLastActivity,
  updatePreferences,
  setInitialized,
  updateUserData,
  forceLogout,
  // Selectors
  selectAuth,
  selectUser,
  selectIsAuthenticated,
  selectIsInitialized,
  selectAuthLoading,
  selectLoginLoading,
  selectRegisterLoading,
  selectProfileUpdateLoading,
  selectAuthError,
  selectLoginError,
  selectRegisterError,
  selectProfileUpdateError,
  selectUserPreferences,
  selectLastActivity,
  selectAuthStatus
} from './authSlice';

// Export all movie actions
export {
  fetchMoviesAsync,
  fetchMovieByIdAsync,
  fetchFeaturedMoviesAsync,
  fetchTrendingMoviesAsync,
  searchMoviesAsync,
  fetchGenresAsync,
  fetchMovieReviewsAsync,
  addMovieReviewAsync,
  updateMovieReviewAsync,
  deleteMovieReviewAsync,
  addMovieAsync,
  clearError as clearMovieError,
  clearMoviesError,
  clearReviewsError,
  clearSearchError,
  setFilters,
  clearFilters,
  setSearchQuery,
  clearSearchQuery,
  setCurrentPage,
  setReviewsCurrentPage,
  setViewMode,
  toggleFilterPanel,
  setFilterPanelOpen,
  setCurrentMovie,
  clearCurrentMovie,
  updateMovieRating,
  clearCache,
  setLastFetchTime,
  // Selectors
  selectMovies,
  selectMoviesList,
  selectFeaturedMovies,
  selectTrendingMovies,
  selectCurrentMovie,
  selectCurrentMovieReviews,
  selectGenres,
  selectFilters,
  selectSearchQuery,
  selectCurrentPage,
  selectTotalPages,
  selectTotalMovies,
  selectMoviesLoading,
  selectCurrentMovieLoading,
  selectReviewsLoading,
  selectMoviesError,
  selectCurrentMovieError,
  selectReviewsError,
  selectViewMode,
  selectFilterPanelOpen,
  selectAverageRating,
  selectRatingDistribution,
  selectTotalReviews,
  selectMoviesState,
  selectCurrentMovieState,
  selectSearchState
} from './movieSlice';

// Re-export types for TypeScript (if using TypeScript)
// export type { RootState, AppDispatch, AppStore } from './store';
