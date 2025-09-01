// frontend/src/pages/Home.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { MovieCard, Loader, MovieListLoader } from '../components';
import { getFeaturedMovies, getTrendingMovies, getMovies } from '../api';
import { setFeaturedMovies, setTrendingMovies } from '../store/movieSlice';
import './Home.css';

const Home = () => {
    const dispatch = useDispatch();
    const { isAuthenticated, user } = useSelector((state) => state.auth);
    const { featuredMovies, trendingMovies } = useSelector((state) => state.movies);

    const [loading, setLoading] = useState(true);
    const [featuredLoading, setFeaturedLoading] = useState(true);
    const [trendingLoading, setTrendingLoading] = useState(true);
    const [recentMovies, setRecentMovies] = useState([]);
    const [recentLoading, setRecentLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchHomeData();
    }, []);

    const fetchHomeData = async () => {
        try {
            setLoading(true);
            setError('');

            // Fetch all data in parallel
            const [featuredResult, trendingResult, recentResult] = await Promise.all([
                getFeaturedMovies(8),
                getTrendingMovies(8),
                getMovies({
                    page: 1,
                    limit: 6,
                    sortBy: 'releaseYear',
                    sortOrder: 'desc'
                })
            ]);

            // Handle featured movies
            if (featuredResult.success) {
                dispatch(setFeaturedMovies(featuredResult.data.movies || featuredResult.data));
            } else {
                console.error('Failed to fetch featured movies:', featuredResult.message);
            }
            setFeaturedLoading(false);

            // Handle trending movies
            if (trendingResult.success) {
                dispatch(setTrendingMovies(trendingResult.data.movies || trendingResult.data));
            } else {
                console.error('Failed to fetch trending movies:', trendingResult.message);
            }
            setTrendingLoading(false);

            // Handle recent movies
            if (recentResult.success) {
                setRecentMovies(recentResult.data.movies || recentResult.data);
            } else {
                console.error('Failed to fetch recent movies:', recentResult.message);
            }
            setRecentLoading(false);

        } catch (error) {
            console.error('Error fetching home data:', error);
            setError('Failed to load content. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleWatchlistChange = (movieId, isAdded) => {
        // Handle watchlist changes for MovieCard components
        console.log(`Movie ${movieId} ${isAdded ? 'added to' : 'removed from'} watchlist`);
    };

    if (loading && featuredLoading && trendingLoading && recentLoading) {
        return (
            <div className="home-page">
                <div className="home-loading">
                    <Loader size="large" text="Loading movies..." />
                </div>
            </div>
        );
    }

    return (
        <div className="home-page">
            {/* Hero Section */}
            <section className="hero-section">
                <div className="hero-content">
                    <div className="hero-text">
                        <h1 className="hero-title">
                            Welcome to <span className="brand-name">MovieReview</span>
                        </h1>
                        <p className="hero-subtitle">
                            Discover amazing movies, read honest reviews, and share your thoughts
                            with fellow movie enthusiasts.
                        </p>
                        {isAuthenticated ? (
                            <div className="hero-actions authenticated">
                                <h2>Welcome back, {user?.username}! 👋</h2>
                                <div className="hero-buttons">
                                    <Link to="/movies" className="btn btn-primary">
                                        Browse Movies
                                    </Link>
                                    <Link to="/profile" className="btn btn-secondary">
                                        Your Profile
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <div className="hero-actions">
                                <Link to="/register" className="btn btn-primary">
                                    Join Now
                                </Link>
                                <Link to="/login" className="btn btn-secondary">
                                    Sign In
                                </Link>
                            </div>
                        )}
                    </div>
                    <div className="hero-image">
                        <div className="hero-movie-cards">
                            {/* Sample movie cards for hero decoration */}
                            <div className="hero-card card-1">🎬</div>
                            <div className="hero-card card-2">🍿</div>
                            <div className="hero-card card-3">🎭</div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Error Message */}
            {error && (
                <div className="error-banner">
                    <span className="error-icon">⚠️</span>
                    {error}
                    <button onClick={fetchHomeData} className="retry-button">
                        Retry
                    </button>
                </div>
            )}

            {/* Featured Movies Section */}
            <section className="movies-section featured-section">
                <div className="section-header">
                    <h2 className="section-title">
                        <span className="section-icon">⭐</span>
                        Featured Movies
                    </h2>
                    <Link to="/movies?featured=true" className="section-link">
                        View All Featured
                    </Link>
                </div>

                <div className="movies-container">
                    {featuredLoading ? (
                        <MovieListLoader count={4} />
                    ) : featuredMovies && featuredMovies.length > 0 ? (
                        <div className="movies-grid">
                            {featuredMovies.slice(0, 8).map((movie) => (
                                <MovieCard
                                    key={movie.id}
                                    movie={movie}
                                    size="medium"
                                    showWatchlistButton={isAuthenticated}
                                    onWatchlistChange={handleWatchlistChange}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="no-movies">
                            <span className="no-movies-icon">🎬</span>
                            <p>No featured movies available at the moment.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Trending Movies Section */}
            <section className="movies-section trending-section">
                <div className="section-header">
                    <h2 className="section-title">
                        <span className="section-icon">🔥</span>
                        Trending Now
                    </h2>
                    <Link to="/movies?trending=true" className="section-link">
                        View All Trending
                    </Link>
                </div>

                <div className="movies-container">
                    {trendingLoading ? (
                        <MovieListLoader count={4} />
                    ) : trendingMovies && trendingMovies.length > 0 ? (
                        <div className="movies-grid">
                            {trendingMovies.slice(0, 8).map((movie) => (
                                <MovieCard
                                    key={movie.id}
                                    movie={movie}
                                    size="medium"
                                    showWatchlistButton={isAuthenticated}
                                    onWatchlistChange={handleWatchlistChange}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="no-movies">
                            <span className="no-movies-icon">📈</span>
                            <p>No trending movies available at the moment.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Recent Movies Section */}
            <section className="movies-section recent-section">
                <div className="section-header">
                    <h2 className="section-title">
                        <span className="section-icon">🆕</span>
                        Recently Added
                    </h2>
                    <Link to="/movies?sortBy=releaseYear&sortOrder=desc" className="section-link">
                        View All Recent
                    </Link>
                </div>

                <div className="movies-container">
                    {recentLoading ? (
                        <MovieListLoader count={3} />
                    ) : recentMovies && recentMovies.length > 0 ? (
                        <div className="movies-grid recent-grid">
                            {recentMovies.slice(0, 6).map((movie) => (
                                <MovieCard
                                    key={movie.id}
                                    movie={movie}
                                    size="medium"
                                    showWatchlistButton={isAuthenticated}
                                    onWatchlistChange={handleWatchlistChange}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="no-movies">
                            <span className="no-movies-icon">📅</span>
                            <p>No recent movies available at the moment.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Call to Action Section */}
            <section className="cta-section">
                <div className="cta-content">
                    <h2 className="cta-title">Ready to Discover Your Next Favorite Movie?</h2>
                    <p className="cta-subtitle">
                        Join thousands of movie lovers sharing reviews and recommendations.
                    </p>
                    <div className="cta-buttons">
                        <Link to="/movies" className="btn btn-primary btn-large">
                            Explore All Movies
                        </Link>
                        {!isAuthenticated && (
                            <Link to="/register" className="btn btn-outline btn-large">
                                Create Account
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            {/* Statistics Section */}
            <section className="stats-section">
                <div className="stats-container">
                    <div className="stat-item">
                        <div className="stat-number">
                            {featuredMovies ? featuredMovies.length : '0'}+
                        </div>
                        <div className="stat-label">Featured Movies</div>
                    </div>
                    <div className="stat-item">
                        <div className="stat-number">
                            {isAuthenticated ? '1000' : '999'}+
                        </div>
                        <div className="stat-label">Happy Users</div>
                    </div>
                    <div className="stat-item">
                        <div className="stat-number">5000+</div>
                        <div className="stat-label">Movie Reviews</div>
                    </div>
                    <div className="stat-item">
                        <div className="stat-number">4.8★</div>
                        <div className="stat-label">Average Rating</div>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default Home;
