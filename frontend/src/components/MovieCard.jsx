// frontend/src/components/MovieCard.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { addToWatchlist, removeFromWatchlist, checkWatchlistStatus } from '../api';
import './MovieCard.css';

const MovieCard = ({
    movie,
    showWatchlistButton = true,
    onWatchlistChange,
    size = 'medium' // 'small', 'medium', 'large'
}) => {
    const { isAuthenticated, user } = useSelector((state) => state.auth);
    const [isInWatchlist, setIsInWatchlist] = useState(false);
    const [watchlistLoading, setWatchlistLoading] = useState(false);
    const [imageLoaded, setImageLoaded] = useState(false);
    const [imageError, setImageError] = useState(false);

    // Check if movie is in user's watchlist when component mounts
    useEffect(() => {
        if (isAuthenticated && user?.id && movie?.id) {
            checkIfInWatchlist();
        }
    }, [isAuthenticated, user?.id, movie?.id]);

    const checkIfInWatchlist = async () => {
        try {
            const result = await checkWatchlistStatus(user.id, movie.id);
            if (result.success) {
                setIsInWatchlist(result.data.isInWatchlist);
            }
        } catch (error) {
            console.error('Error checking watchlist status:', error);
        }
    };

    const handleWatchlistToggle = async (e) => {
        e.preventDefault(); // Prevent navigation when clicking the watchlist button
        e.stopPropagation();

        if (!isAuthenticated) {
            // Redirect to login or show login modal
            return;
        }

        setWatchlistLoading(true);
        try {
            let result;
            if (isInWatchlist) {
                result = await removeFromWatchlist(user.id, movie.id);
            } else {
                result = await addToWatchlist(user.id, movie.id);
            }

            if (result.success) {
                setIsInWatchlist(!isInWatchlist);

                // Notify parent component of watchlist change
                if (onWatchlistChange) {
                    onWatchlistChange(movie.id, !isInWatchlist);
                }
            } else {
                console.error('Watchlist operation failed:', result.message);
            }
        } catch (error) {
            console.error('Error toggling watchlist:', error);
        } finally {
            setWatchlistLoading(false);
        }
    };

    const handleImageLoad = () => {
        setImageLoaded(true);
    };

    const handleImageError = () => {
        setImageError(true);
        setImageLoaded(true);
    };

    const formatRating = (rating) => {
        if (!rating) return 'N/A';
        return typeof rating === 'number' ? rating.toFixed(1) : rating;
    };

    const formatYear = (year) => {
        if (!year) return '';
        return typeof year === 'number' ? year : new Date(year).getFullYear();
    };

    const renderStars = (rating) => {
        const stars = [];
        const fullStars = Math.floor(rating);
        const hasHalfStar = rating % 1 !== 0;

        for (let i = 0; i < 5; i++) {
            if (i < fullStars) {
                stars.push(<span key={i} className="star filled">★</span>);
            } else if (i === fullStars && hasHalfStar) {
                stars.push(<span key={i} className="star half">★</span>);
            } else {
                stars.push(<span key={i} className="star empty">☆</span>);
            }
        }

        return stars;
    };

    if (!movie) {
        return <div className="movie-card-skeleton"></div>;
    }

    return (
        <div className={`movie-card ${size}`}>
            <Link to={`/movies/${movie.id}`} className="movie-card-link">
                <div className="movie-card-image-container">
                    {!imageLoaded && (
                        <div className="movie-card-image-placeholder">
                            <div className="image-loader"></div>
                        </div>
                    )}

                    {imageError ? (
                        <div className="movie-card-image-error">
                            <span className="error-icon">🎬</span>
                            <span className="error-text">No Image</span>
                        </div>
                    ) : (
                        <img
                            src={movie.posterUrl || '/default-movie-poster.jpg'}
                            alt={`${movie.title} poster`}
                            className={`movie-card-image ${imageLoaded ? 'loaded' : ''}`}
                            onLoad={handleImageLoad}
                            onError={handleImageError}
                            loading="lazy"
                        />
                    )}

                    {/* Overlay with movie info */}
                    <div className="movie-card-overlay">
                        <div className="movie-card-overlay-content">
                            <h3 className="movie-title">{movie.title}</h3>
                            <div className="movie-meta">
                                {movie.genre && (
                                    <span className="movie-genre">{movie.genre}</span>
                                )}
                                {movie.releaseYear && (
                                    <span className="movie-year">({formatYear(movie.releaseYear)})</span>
                                )}
                            </div>
                            {movie.synopsis && size !== 'small' && (
                                <p className="movie-synopsis">
                                    {movie.synopsis.length > 100
                                        ? `${movie.synopsis.substring(0, 100)}...`
                                        : movie.synopsis
                                    }
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Watchlist button */}
                    {showWatchlistButton && isAuthenticated && (
                        <button
                            className={`watchlist-btn ${isInWatchlist ? 'added' : 'add'} ${watchlistLoading ? 'loading' : ''}`}
                            onClick={handleWatchlistToggle}
                            disabled={watchlistLoading}
                            title={isInWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
                        >
                            {watchlistLoading ? (
                                <span className="loading-spinner"></span>
                            ) : isInWatchlist ? (
                                <span className="watchlist-icon">✓</span>
                            ) : (
                                <span className="watchlist-icon">+</span>
                            )}
                        </button>
                    )}
                </div>

                <div className="movie-card-content">
                    <h3 className="movie-card-title">{movie.title}</h3>

                    <div className="movie-card-rating">
                        <div className="rating-stars">
                            {renderStars(movie.averageRating || 0)}
                        </div>
                        <span className="rating-value">
                            {formatRating(movie.averageRating)}
                        </span>
                        {movie.reviewsCount && (
                            <span className="reviews-count">
                                ({movie.reviewsCount} reviews)
                            </span>
                        )}
                    </div>

                    {size !== 'small' && (
                        <div className="movie-card-details">
                            {movie.director && (
                                <p className="movie-director">
                                    <strong>Director:</strong> {movie.director}
                                </p>
                            )}
                            {movie.genre && (
                                <p className="movie-genre-text">
                                    <strong>Genre:</strong> {movie.genre}
                                </p>
                            )}
                            {movie.releaseYear && (
                                <p className="movie-year-text">
                                    <strong>Year:</strong> {formatYear(movie.releaseYear)}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </Link>
        </div>
    );
};

export default MovieCard;
