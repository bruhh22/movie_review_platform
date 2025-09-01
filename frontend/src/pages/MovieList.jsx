// frontend/src/pages/MovieList.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { MovieCard, Loader, MovieListLoader } from '../components';
import { getMovies, getMovieGenres, searchMovies } from '../api';
import { setMovies, setGenres, setCurrentPage, setFilters } from '../store/movieSlice';
import './MovieList.css';

const MovieList = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const {
        movies,
        genres,
        currentPage,
        totalPages,
        totalMovies,
        filters: storeFilters
    } = useSelector((state) => state.movies);

    const { isAuthenticated } = useSelector((state) => state.auth);

    const [loading, setLoading] = useState(true);
    const [genresLoading, setGenresLoading] = useState(true);
    const [searchLoading, setSearchLoading] = useState(false);
    const [error, setError] = useState('');

    // Local filter state
    const [filters, setLocalFilters] = useState({
        search: '',
        genre: '',
        year: '',
        minRating: 0,
        sortBy: 'title',
        sortOrder: 'asc'
    });

    const [tempFilters, setTempFilters] = useState({ ...filters });
    const [showFilters, setShowFilters] = useState(false);

    // Parse URL parameters on component mount
    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const urlFilters = {
            search: searchParams.get('search') || '',
            genre: searchParams.get('genre') || '',
            year: searchParams.get('year') || '',
            minRating: parseFloat(searchParams.get('minRating')) || 0,
            sortBy: searchParams.get('sortBy') || 'title',
            sortOrder: searchParams.get('sortOrder') || 'asc',
            featured: searchParams.get('featured') || '',
            trending: searchParams.get('trending') || ''
        };

        setFilters(urlFilters);
        setTempFilters(urlFilters);
        dispatch(setFilters(urlFilters));

        const page = parseInt(searchParams.get('page')) || 1;
        dispatch(setCurrentPage(page));
    }, [location.search, dispatch]);

    // Fetch genres on component mount
    useEffect(() => {
        fetchGenres();
    }, []);

    // Fetch movies when filters or page changes
    useEffect(() => {
        fetchMovies();
    }, [filters, currentPage]);

    const fetchGenres = async () => {
        try {
            setGenresLoading(true);
            const result = await getMovieGenres();

            if (result.success) {
                dispatch(setGenres(result.data));
            } else {
                console.error('Failed to fetch genres:', result.message);
            }
        } catch (error) {
            console.error('Error fetching genres:', error);
        } finally {
            setGenresLoading(false);
        }
    };

    const fetchMovies = async () => {
        try {
            setLoading(true);
            setError('');

            const searchParams = {
                page: currentPage,
                limit: 20,
                ...filters
            };

            // Remove empty values
            Object.keys(searchParams).forEach(key => {
                if (searchParams[key] === '' || searchParams[key] === 0) {
                    delete searchParams[key];
                }
            });

            let result;
            if (filters.search) {
                setSearchLoading(true);
                result = await searchMovies(searchParams);
                setSearchLoading(false);
            } else {
                result = await getMovies(searchParams);
            }

            if (result.success) {
                dispatch(setMovies({
                    movies: result.data.movies || result.data,
                    totalPages: result.data.totalPages || 1,
                    totalMovies: result.data.totalMovies || result.data.length,
                    currentPage: result.data.currentPage || currentPage
                }));
            } else {
                setError(result.message || 'Failed to fetch movies');
            }
        } catch (error) {
            console.error('Error fetching movies:', error);
            setError('An error occurred while fetching movies');
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = (filterName, value) => {
        setTempFilters(prev => ({
            ...prev,
            [filterName]: value
        }));
    };

    const applyFilters = () => {
        setFilters(tempFilters);
        dispatch(setFilters(tempFilters));
        dispatch(setCurrentPage(1));
        updateURL({ ...tempFilters, page: 1 });
        setShowFilters(false);
    };

    const clearFilters = () => {
        const clearedFilters = {
            search: '',
            genre: '',
            year: '',
            minRating: 0,
            sortBy: 'title',
            sortOrder: 'asc'
        };

        setTempFilters(clearedFilters);
        setFilters(clearedFilters);
        dispatch(setFilters(clearedFilters));
        dispatch(setCurrentPage(1));
        updateURL({ ...clearedFilters, page: 1 });
        setShowFilters(false);
    };

    const updateURL = (newFilters) => {
        const searchParams = new URLSearchParams();

        Object.keys(newFilters).forEach(key => {
            if (newFilters[key] && newFilters[key] !== '' && newFilters[key] !== 0) {
                searchParams.set(key, newFilters[key]);
            }
        });

        const newURL = `${location.pathname}?${searchParams.toString()}`;
        navigate(newURL, { replace: true });
    };

    const handlePageChange = (newPage) => {
        if (newPage >= 1 && newPage <= totalPages) {
            dispatch(setCurrentPage(newPage));
            updateURL({ ...filters, page: newPage });
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const handleWatchlistChange = (movieId, isAdded) => {
        console.log(`Movie ${movieId} ${isAdded ? 'added to' : 'removed from'} watchlist`);
    };

    // Generate year options for filter
    const yearOptions = useMemo(() => {
        const currentYear = new Date().getFullYear();
        const years = [];
        for (let year = currentYear; year >= 1900; year--) {
            years.push(year);
        }
        return years;
    }, []);

    // Generate pagination numbers
    const getPaginationNumbers = () => {
        const delta = 2; // Number of pages to show on each side of current page
        const range = [];
        const rangeWithDots = [];

        for (let i = Math.max(2, currentPage - delta);
            i <= Math.min(totalPages - 1, currentPage + delta);
            i++) {
            range.push(i);
        }

        if (currentPage - delta > 2) {
            rangeWithDots.push(1, '...');
        } else {
            rangeWithDots.push(1);
        }

        rangeWithDots.push(...range);

        if (currentPage + delta < totalPages - 1) {
            rangeWithDots.push('...', totalPages);
        } else if (totalPages > 1) {
            rangeWithDots.push(totalPages);
        }

        return rangeWithDots;
    };

    return (
        <div className="movie-list-page">
            {/* Page Header */}
            <div className="page-header">
                <div className="page-header-content">
                    <h1 className="page-title">
                        {filters.search ? `Search Results for "${filters.search}"` : 'All Movies'}
                    </h1>
                    <p className="page-subtitle">
                        {loading ? 'Loading...' : `${totalMovies} movies found`}
                    </p>
                </div>

                {/* Quick Search */}
                <div className="quick-search">
                    <div className="search-input-container">
                        <input
                            type="text"
                            className="search-input"
                            placeholder="Search movies..."
                            value={tempFilters.search}
                            onChange={(e) => handleFilterChange('search', e.target.value)}
                            onKeyPress={(e) => {
                                if (e.key === 'Enter') {
                                    applyFilters();
                                }
                            }}
                        />
                        <button
                            className="search-button"
                            onClick={applyFilters}
                            disabled={searchLoading}
                        >
                            {searchLoading ? <Loader size="small" color="white" /> : '🔍'}
                        </button>
                    </div>

                    <button
                        className="filter-toggle"
                        onClick={() => setShowFilters(!showFilters)}
                    >
                        <span className="filter-icon">⚙️</span>
                        Filters
                        {Object.values(tempFilters).some(value => value && value !== 0 && value !== 'title' && value !== 'asc') && (
                            <span className="filter-badge">•</span>
                        )}
                    </button>
                </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
                <div className="filters-panel">
                    <div className="filters-content">
                        <div className="filter-group">
                            <label className="filter-label">Genre</label>
                            <select
                                className="filter-select"
                                value={tempFilters.genre}
                                onChange={(e) => handleFilterChange('genre', e.target.value)}
                                disabled={genresLoading}
                            >
                                <option value="">All Genres</option>
                                {genres.map((genre) => (
                                    <option key={genre} value={genre}>
                                        {genre}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="filter-group">
                            <label className="filter-label">Year</label>
                            <select
                                className="filter-select"
                                value={tempFilters.year}
                                onChange={(e) => handleFilterChange('year', e.target.value)}
                            >
                                <option value="">Any Year</option>
                                {yearOptions.slice(0, 50).map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="filter-group">
                            <label className="filter-label">
                                Minimum Rating: {tempFilters.minRating.toFixed(1)}
                            </label>
                            <input
                                type="range"
                                className="filter-range"
                                min="0"
                                max="5"
                                step="0.1"
                                value={tempFilters.minRating}
                                onChange={(e) => handleFilterChange('minRating', parseFloat(e.target.value))}
                            />
                        </div>

                        <div className="filter-group">
                            <label className="filter-label">Sort By</label>
                            <select
                                className="filter-select"
                                value={tempFilters.sortBy}
                                onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                            >
                                <option value="title">Title</option>
                                <option value="releaseYear">Release Year</option>
                                <option value="averageRating">Rating</option>
                                <option value="createdAt">Date Added</option>
                            </select>
                        </div>

                        <div className="filter-group">
                            <label className="filter-label">Order</label>
                            <select
                                className="filter-select"
                                value={tempFilters.sortOrder}
                                onChange={(e) => handleFilterChange('sortOrder', e.target.value)}
                            >
                                <option value="asc">Ascending</option>
                                <option value="desc">Descending</option>
                            </select>
                        </div>
                    </div>

                    <div className="filter-actions">
                        <button className="btn btn-secondary" onClick={clearFilters}>
                            Clear All
                        </button>
                        <button className="btn btn-primary" onClick={applyFilters}>
                            Apply Filters
                        </button>
                    </div>
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="error-banner">
                    <span className="error-icon">⚠️</span>
                    {error}
                    <button onClick={fetchMovies} className="retry-button">
                        Retry
                    </button>
                </div>
            )}

            {/* Movies Grid */}
            <div className="movies-content">
                {loading ? (
                    <MovieListLoader count={20} />
                ) : movies && movies.length > 0 ? (
                    <>
                        <div className="movies-grid">
                            {movies.map((movie) => (
                                <MovieCard
                                    key={movie.id}
                                    movie={movie}
                                    size="medium"
                                    showWatchlistButton={isAuthenticated}
                                    onWatchlistChange={handleWatchlistChange}
                                />
                            ))}
                        </div>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="pagination">
                                <div className="pagination-info">
                                    Showing page {currentPage} of {totalPages}
                                    ({totalMovies} total movies)
                                </div>

                                <div className="pagination-controls">
                                    <button
                                        className="pagination-btn"
                                        onClick={() => handlePageChange(currentPage - 1)}
                                        disabled={currentPage === 1}
                                    >
                                        ‹ Previous
                                    </button>

                                    <div className="pagination-numbers">
                                        {getPaginationNumbers().map((pageNum, index) => (
                                            <button
                                                key={index}
                                                className={`pagination-number ${pageNum === currentPage ? 'active' : ''
                                                    } ${pageNum === '...' ? 'dots' : ''}`}
                                                onClick={() => pageNum !== '...' && handlePageChange(pageNum)}
                                                disabled={pageNum === '...'}
                                            >
                                                {pageNum}
                                            </button>
                                        ))}
                                    </div>

                                    <button
                                        className="pagination-btn"
                                        onClick={() => handlePageChange(currentPage + 1)}
                                        disabled={currentPage === totalPages}
                                    >
                                        Next ›
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="no-movies">
                        <div className="no-movies-icon">🎬</div>
                        <h3>No Movies Found</h3>
                        <p>
                            {filters.search
                                ? `No movies match your search for "${filters.search}"`
                                : 'No movies match your current filters'
                            }
                        </p>
                        <button className="btn btn-primary" onClick={clearFilters}>
                            Clear Filters
                        </button>
                    </div>
                )}
            </div>

            {/* Results Summary */}
            {!loading && movies && movies.length > 0 && (
                <div className="results-summary">
                    <div className="summary-stats">
                        <div className="stat">
                            <strong>{movies.length}</strong> movies on this page
                        </div>
                        <div className="stat">
                            <strong>{totalMovies}</strong> total results
                        </div>
                        {filters.genre && (
                            <div className="stat">
                                Genre: <strong>{filters.genre}</strong>
                            </div>
                        )}
                        {filters.year && (
                            <div className="stat">
                                Year: <strong>{filters.year}</strong>
                            </div>
                        )}
                        {filters.minRating > 0 && (
                            <div className="stat">
                                Min Rating: <strong>{filters.minRating.toFixed(1)}+</strong>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default MovieList;
