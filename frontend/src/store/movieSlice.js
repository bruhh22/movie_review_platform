// frontend/src/store/movieSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
    getMovies,
    getMovieById,
    getFeaturedMovies,
    getTrendingMovies,
    searchMovies,
    getMovieGenres,
    addMovie
} from '../api/movies';
import {
    getMovieReviews,
    addMovieReview,
    updateReview,
    deleteReview,
    getUserReviewForMovie
} from '../api/reviews';

// Async thunks for movie actions
export const fetchMoviesAsync = createAsyncThunk(
    'movies/fetchMovies',
    async (params = {}, { rejectWithValue }) => {
        try {
            const result = await getMovies(params);

            if (result.success) {
                return {
                    movies: result.data.movies || result.data,
                    totalMovies: result.data.totalMovies || result.data.length,
                    totalPages: result.data.totalPages || Math.ceil((result.data.totalMovies || result.data.length) / (params.limit || 20)),
                    currentPage: result.data.currentPage || params.page || 1,
                    filters: params
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to fetch movies');
        }
    }
);

export const fetchMovieByIdAsync = createAsyncThunk(
    'movies/fetchMovieById',
    async (movieId, { rejectWithValue }) => {
        try {
            const result = await getMovieById(movieId);

            if (result.success) {
                return result.data;
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to fetch movie details');
        }
    }
);

export const fetchFeaturedMoviesAsync = createAsyncThunk(
    'movies/fetchFeaturedMovies',
    async (limit = 8, { rejectWithValue }) => {
        try {
            const result = await getFeaturedMovies(limit);

            if (result.success) {
                return result.data.movies || result.data;
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to fetch featured movies');
        }
    }
);

export const fetchTrendingMoviesAsync = createAsyncThunk(
    'movies/fetchTrendingMovies',
    async (limit = 8, { rejectWithValue }) => {
        try {
            const result = await getTrendingMovies(limit);

            if (result.success) {
                return result.data.movies || result.data;
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to fetch trending movies');
        }
    }
);

export const searchMoviesAsync = createAsyncThunk(
    'movies/searchMovies',
    async (params, { rejectWithValue }) => {
        try {
            const result = await searchMovies(params);

            if (result.success) {
                return {
                    movies: result.data.movies || result.data,
                    totalMovies: result.data.totalMovies || result.data.length,
                    totalPages: result.data.totalPages || Math.ceil((result.data.totalMovies || result.data.length) / (params.limit || 20)),
                    currentPage: result.data.currentPage || params.page || 1,
                    searchQuery: params.search || '',
                    filters: params
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Search failed');
        }
    }
);

export const fetchGenresAsync = createAsyncThunk(
    'movies/fetchGenres',
    async (_, { rejectWithValue }) => {
        try {
            const result = await getMovieGenres();

            if (result.success) {
                return result.data;
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to fetch genres');
        }
    }
);

export const fetchMovieReviewsAsync = createAsyncThunk(
    'movies/fetchMovieReviews',
    async ({ movieId, params = {} }, { rejectWithValue }) => {
        try {
            const result = await getMovieReviews(movieId, params);

            if (result.success) {
                return {
                    movieId,
                    reviews: result.data.reviews || result.data,
                    totalReviews: result.data.totalReviews || result.data.length,
                    averageRating: result.data.averageRating || 0,
                    ratingDistribution: result.data.ratingDistribution || {},
                    currentPage: result.data.currentPage || params.page || 1,
                    totalPages: result.data.totalPages || 1
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to fetch reviews');
        }
    }
);

export const addMovieReviewAsync = createAsyncThunk(
    'movies/addMovieReview',
    async ({ movieId, reviewData }, { rejectWithValue, getState }) => {
        try {
            const result = await addMovieReview(movieId, reviewData);

            if (result.success) {
                return {
                    movieId,
                    review: result.data,
                    newAverageRating: result.data.movieAverageRating
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to add review');
        }
    }
);

export const updateMovieReviewAsync = createAsyncThunk(
    'movies/updateMovieReview',
    async ({ reviewId, reviewData }, { rejectWithValue }) => {
        try {
            const result = await updateReview(reviewId, reviewData);

            if (result.success) {
                return {
                    reviewId,
                    review: result.data,
                    newAverageRating: result.data.movieAverageRating
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to update review');
        }
    }
);

export const deleteMovieReviewAsync = createAsyncThunk(
    'movies/deleteMovieReview',
    async ({ reviewId, movieId }, { rejectWithValue }) => {
        try {
            const result = await deleteReview(reviewId);

            if (result.success) {
                return {
                    reviewId,
                    movieId,
                    newAverageRating: result.data.movieAverageRating
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to delete review');
        }
    }
);

export const addMovieAsync = createAsyncThunk(
    'movies/addMovie',
    async (movieData, { rejectWithValue }) => {
        try {
            const result = await addMovie(movieData);

            if (result.success) {
                return result.data;
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Failed to add movie');
        }
    }
);

// Initial state
const initialState = {
    // Movie lists
    movies: [],
    featuredMovies: [],
    trendingMovies: [],

    // Current movie details
    currentMovie: null,
    currentMovieReviews: [],

    // Search and filters
    searchQuery: '',
    filters: {
        genre: '',
        year: '',
        minRating: 0,
        sortBy: 'title',
        sortOrder: 'asc'
    },

    // Pagination
    currentPage: 1,
    totalPages: 1,
    totalMovies: 0,
    reviewsCurrentPage: 1,
    reviewsTotalPages: 1,
    totalReviews: 0,

    // Metadata
    genres: [],
    averageRating: 0,
    ratingDistribution: {},

    // Loading states
    loading: false,
    moviesLoading: false,
    featuredMoviesLoading: false,
    trendingMoviesLoading: false,
    currentMovieLoading: false,
    reviewsLoading: false,
    genresLoading: false,
    searchLoading: false,
    addReviewLoading: false,
    updateReviewLoading: false,
    deleteReviewLoading: false,
    addMovieLoading: false,

    // Error states
    error: null,
    moviesError: null,
    featuredMoviesError: null,
    trendingMoviesError: null,
    currentMovieError: null,
    reviewsError: null,
    genresError: null,
    searchError: null,
    addReviewError: null,
    updateReviewError: null,
    deleteReviewError: null,
    addMovieError: null,

    // UI state
    viewMode: 'grid', // 'grid' or 'list'
    sortOption: 'title',
    filterPanelOpen: false,

    // Cache for performance
    moviesCache: {},
    reviewsCache: {},
    lastFetchTime: null
};

const movieSlice = createSlice({
    name: 'movies',
    initialState,
    reducers: {
        // Clear errors
        clearError: (state) => {
            state.error = null;
            state.moviesError = null;
            state.featuredMoviesError = null;
            state.trendingMoviesError = null;
            state.currentMovieError = null;
            state.reviewsError = null;
            state.genresError = null;
            state.searchError = null;
            state.addReviewError = null;
            state.updateReviewError = null;
            state.deleteReviewError = null;
            state.addMovieError = null;
        },

        clearMoviesError: (state) => {
            state.moviesError = null;
        },

        clearReviewsError: (state) => {
            state.reviewsError = null;
        },

        clearSearchError: (state) => {
            state.searchError = null;
        },

        // Filter and search actions
        setFilters: (state, action) => {
            state.filters = {
                ...state.filters,
                ...action.payload
            };
        },

        clearFilters: (state) => {
            state.filters = {
                genre: '',
                year: '',
                minRating: 0,
                sortBy: 'title',
                sortOrder: 'asc'
            };
            state.searchQuery = '';
        },

        setSearchQuery: (state, action) => {
            state.searchQuery = action.payload;
        },

        clearSearchQuery: (state) => {
            state.searchQuery = '';
        },

        // Pagination actions
        setCurrentPage: (state, action) => {
            state.currentPage = action.payload;
        },

        setReviewsCurrentPage: (state, action) => {
            state.reviewsCurrentPage = action.payload;
        },

        // UI actions
        setViewMode: (state, action) => {
            state.viewMode = action.payload;
        },

        toggleFilterPanel: (state) => {
            state.filterPanelOpen = !state.filterPanelOpen;
        },

        setFilterPanelOpen: (state, action) => {
            state.filterPanelOpen = action.payload;
        },

        // Data actions
        setCurrentMovie: (state, action) => {
            state.currentMovie = action.payload;

            // Cache the movie
            if (action.payload && action.payload.id) {
                state.moviesCache[action.payload.id] = action.payload;
            }
        },

        clearCurrentMovie: (state) => {
            state.currentMovie = null;
            state.currentMovieReviews = [];
            state.reviewsCurrentPage = 1;
            state.reviewsTotalPages = 1;
            state.totalReviews = 0;
            state.averageRating = 0;
            state.ratingDistribution = {};
        },

        updateMovieRating: (state, action) => {
            const { movieId, newRating } = action.payload;

            // Update current movie if it matches
            if (state.currentMovie && state.currentMovie.id === movieId) {
                state.currentMovie.averageRating = newRating;
            }

            // Update in movies list
            const movieIndex = state.movies.findIndex(movie => movie.id === movieId);
            if (movieIndex !== -1) {
                state.movies[movieIndex].averageRating = newRating;
            }

            // Update in featured movies
            const featuredIndex = state.featuredMovies.findIndex(movie => movie.id === movieId);
            if (featuredIndex !== -1) {
                state.featuredMovies[featuredIndex].averageRating = newRating;
            }

            // Update in trending movies
            const trendingIndex = state.trendingMovies.findIndex(movie => movie.id === movieId);
            if (trendingIndex !== -1) {
                state.trendingMovies[trendingIndex].averageRating = newRating;
            }

            // Update in cache
            if (state.moviesCache[movieId]) {
                state.moviesCache[movieId].averageRating = newRating;
            }
        },

        // Cache management
        clearCache: (state) => {
            state.moviesCache = {};
            state.reviewsCache = {};
        },

        setLastFetchTime: (state) => {
            state.lastFetchTime = new Date().toISOString();
        }
    },

    extraReducers: (builder) => {
        // Fetch Movies
        builder
            .addCase(fetchMoviesAsync.pending, (state) => {
                state.moviesLoading = true;
                state.loading = true;
                state.moviesError = null;
            })
            .addCase(fetchMoviesAsync.fulfilled, (state, action) => {
                state.moviesLoading = false;
                state.loading = false;
                state.movies = action.payload.movies;
                state.totalMovies = action.payload.totalMovies;
                state.totalPages = action.payload.totalPages;
                state.currentPage = action.payload.currentPage;
                state.filters = { ...state.filters, ...action.payload.filters };
                state.lastFetchTime = new Date().toISOString();
            })
            .addCase(fetchMoviesAsync.rejected, (state, action) => {
                state.moviesLoading = false;
                state.loading = false;
                state.moviesError = action.payload;
                state.error = action.payload;
            });

        // Fetch Movie by ID
        builder
            .addCase(fetchMovieByIdAsync.pending, (state) => {
                state.currentMovieLoading = true;
                state.currentMovieError = null;
            })
            .addCase(fetchMovieByIdAsync.fulfilled, (state, action) => {
                state.currentMovieLoading = false;
                state.currentMovie = action.payload;

                // Cache the movie
                if (action.payload.id) {
                    state.moviesCache[action.payload.id] = action.payload;
                }
            })
            .addCase(fetchMovieByIdAsync.rejected, (state, action) => {
                state.currentMovieLoading = false;
                state.currentMovieError = action.payload;
            });

        // Fetch Featured Movies
        builder
            .addCase(fetchFeaturedMoviesAsync.pending, (state) => {
                state.featuredMoviesLoading = true;
                state.featuredMoviesError = null;
            })
            .addCase(fetchFeaturedMoviesAsync.fulfilled, (state, action) => {
                state.featuredMoviesLoading = false;
                state.featuredMovies = action.payload;
            })
            .addCase(fetchFeaturedMoviesAsync.rejected, (state, action) => {
                state.featuredMoviesLoading = false;
                state.featuredMoviesError = action.payload;
            });

        // Fetch Trending Movies
        builder
            .addCase(fetchTrendingMoviesAsync.pending, (state) => {
                state.trendingMoviesLoading = true;
                state.trendingMoviesError = null;
            })
            .addCase(fetchTrendingMoviesAsync.fulfilled, (state, action) => {
                state.trendingMoviesLoading = false;
                state.trendingMovies = action.payload;
            })
            .addCase(fetchTrendingMoviesAsync.rejected, (state, action) => {
                state.trendingMoviesLoading = false;
                state.trendingMoviesError = action.payload;
            });

        // Search Movies
        builder
            .addCase(searchMoviesAsync.pending, (state) => {
                state.searchLoading = true;
                state.searchError = null;
            })
            .addCase(searchMoviesAsync.fulfilled, (state, action) => {
                state.searchLoading = false;
                state.movies = action.payload.movies;
                state.totalMovies = action.payload.totalMovies;
                state.totalPages = action.payload.totalPages;
                state.currentPage = action.payload.currentPage;
                state.searchQuery = action.payload.searchQuery;
                state.filters = { ...state.filters, ...action.payload.filters };
            })
            .addCase(searchMoviesAsync.rejected, (state, action) => {
                state.searchLoading = false;
                state.searchError = action.payload;
            });

        // Fetch Genres
        builder
            .addCase(fetchGenresAsync.pending, (state) => {
                state.genresLoading = true;
                state.genresError = null;
            })
            .addCase(fetchGenresAsync.fulfilled, (state, action) => {
                state.genresLoading = false;
                state.genres = action.payload;
            })
            .addCase(fetchGenresAsync.rejected, (state, action) => {
                state.genresLoading = false;
                state.genresError = action.payload;
            });

        // Fetch Movie Reviews
        builder
            .addCase(fetchMovieReviewsAsync.pending, (state) => {
                state.reviewsLoading = true;
                state.reviewsError = null;
            })
            .addCase(fetchMovieReviewsAsync.fulfilled, (state, action) => {
                state.reviewsLoading = false;
                state.currentMovieReviews = action.payload.reviews;
                state.totalReviews = action.payload.totalReviews;
                state.averageRating = action.payload.averageRating;
                state.ratingDistribution = action.payload.ratingDistribution;
                state.reviewsCurrentPage = action.payload.currentPage;
                state.reviewsTotalPages = action.payload.totalPages;

                // Cache reviews
                state.reviewsCache[action.payload.movieId] = action.payload.reviews;
            })
            .addCase(fetchMovieReviewsAsync.rejected, (state, action) => {
                state.reviewsLoading = false;
                state.reviewsError = action.payload;
            });

        // Add Movie Review
        builder
            .addCase(addMovieReviewAsync.pending, (state) => {
                state.addReviewLoading = true;
                state.addReviewError = null;
            })
            .addCase(addMovieReviewAsync.fulfilled, (state, action) => {
                state.addReviewLoading = false;

                // Add review to current movie reviews
                state.currentMovieReviews.unshift(action.payload.review);
                state.totalReviews += 1;

                // Update movie rating
                if (action.payload.newAverageRating) {
                    movieSlice.caseReducers.updateMovieRating(state, {
                        payload: {
                            movieId: action.payload.movieId,
                            newRating: action.payload.newAverageRating
                        }
                    });
                    state.averageRating = action.payload.newAverageRating;
                }
            })
            .addCase(addMovieReviewAsync.rejected, (state, action) => {
                state.addReviewLoading = false;
                state.addReviewError = action.payload;
            });

        // Update Movie Review
        builder
            .addCase(updateMovieReviewAsync.pending, (state) => {
                state.updateReviewLoading = true;
                state.updateReviewError = null;
            })
            .addCase(updateMovieReviewAsync.fulfilled, (state, action) => {
                state.updateReviewLoading = false;

                // Update review in current movie reviews
                const reviewIndex = state.currentMovieReviews.findIndex(
                    review => review.id === action.payload.reviewId
                );
                if (reviewIndex !== -1) {
                    state.currentMovieReviews[reviewIndex] = action.payload.review;
                }

                // Update movie rating if provided
                if (action.payload.newAverageRating) {
                    state.averageRating = action.payload.newAverageRating;
                }
            })
            .addCase(updateMovieReviewAsync.rejected, (state, action) => {
                state.updateReviewLoading = false;
                state.updateReviewError = action.payload;
            });

        // Delete Movie Review
        builder
            .addCase(deleteMovieReviewAsync.pending, (state) => {
                state.deleteReviewLoading = true;
                state.deleteReviewError = null;
            })
            .addCase(deleteMovieReviewAsync.fulfilled, (state, action) => {
                state.deleteReviewLoading = false;

                // Remove review from current movie reviews
                state.currentMovieReviews = state.currentMovieReviews.filter(
                    review => review.id !== action.payload.reviewId
                );
                state.totalReviews = Math.max(0, state.totalReviews - 1);

                // Update movie rating if provided
                if (action.payload.newAverageRating) {
                    movieSlice.caseReducers.updateMovieRating(state, {
                        payload: {
                            movieId: action.payload.movieId,
                            newRating: action.payload.newAverageRating
                        }
                    });
                    state.averageRating = action.payload.newAverageRating;
                }
            })
            .addCase(deleteMovieReviewAsync.rejected, (state, action) => {
                state.deleteReviewLoading = false;
                state.deleteReviewError = action.payload;
            });

        // Add Movie (Admin)
        builder
            .addCase(addMovieAsync.pending, (state) => {
                state.addMovieLoading = true;
                state.addMovieError = null;
            })
            .addCase(addMovieAsync.fulfilled, (state, action) => {
                state.addMovieLoading = false;

                // Add movie to the beginning of the list
                state.movies.unshift(action.payload);
                state.totalMovies += 1;
            })
            .addCase(addMovieAsync.rejected, (state, action) => {
                state.addMovieLoading = false;
                state.addMovieError = action.payload;
            });
    }
});

// Export actions
export const {
    clearError,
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
    setLastFetchTime
} = movieSlice.actions;

// Selectors
export const selectMovies = (state) => state.movies;
export const selectMoviesList = (state) => state.movies.movies;
export const selectFeaturedMovies = (state) => state.movies.featuredMovies;
export const selectTrendingMovies = (state) => state.movies.trendingMovies;
export const selectCurrentMovie = (state) => state.movies.currentMovie;
export const selectCurrentMovieReviews = (state) => state.movies.currentMovieReviews;
export const selectGenres = (state) => state.movies.genres;
export const selectFilters = (state) => state.movies.filters;
export const selectSearchQuery = (state) => state.movies.searchQuery;
export const selectCurrentPage = (state) => state.movies.currentPage;
export const selectTotalPages = (state) => state.movies.totalPages;
export const selectTotalMovies = (state) => state.movies.totalMovies;
export const selectMoviesLoading = (state) => state.movies.moviesLoading;
export const selectCurrentMovieLoading = (state) => state.movies.currentMovieLoading;
export const selectReviewsLoading = (state) => state.movies.reviewsLoading;
export const selectMoviesError = (state) => state.movies.moviesError;
export const selectCurrentMovieError = (state) => state.movies.currentMovieError;
export const selectReviewsError = (state) => state.movies.reviewsError;
export const selectViewMode = (state) => state.movies.viewMode;
export const selectFilterPanelOpen = (state) => state.movies.filterPanelOpen;
export const selectAverageRating = (state) => state.movies.averageRating;
export const selectRatingDistribution = (state) => state.movies.ratingDistribution;
export const selectTotalReviews = (state) => state.movies.totalReviews;

// Compound selectors
export const selectMoviesState = (state) => ({
    movies: state.movies.movies,
    loading: state.movies.moviesLoading,
    error: state.movies.moviesError,
    totalMovies: state.movies.totalMovies,
    totalPages: state.movies.totalPages,
    currentPage: state.movies.currentPage
});

export const selectCurrentMovieState = (state) => ({
    movie: state.movies.currentMovie,
    reviews: state.movies.currentMovieReviews,
    loading: state.movies.currentMovieLoading,
    reviewsLoading: state.movies.reviewsLoading,
    error: state.movies.currentMovieError,
    averageRating: state.movies.averageRating,
    totalReviews: state.movies.totalReviews,
    ratingDistribution: state.movies.ratingDistribution
});

export const selectSearchState = (state) => ({
    query: state.movies.searchQuery,
    filters: state.movies.filters,
    loading: state.movies.searchLoading,
    error: state.movies.searchError,
    results: state.movies.movies
});

// Export reducer
export default movieSlice.reducer;
