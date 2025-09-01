// frontend/src/pages/MovieDetail.jsx
import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { ReviewForm, Loader, PageLoader, ReviewListLoader } from '../components';
import {
    getMovieById,
    getMovieReviews,
    addToWatchlist,
    removeFromWatchlist,
    checkWatchlistStatus,
    getUserReviewForMovie
} from '../api';
import { setCurrentMovie } from '../store/movieSlice';
import './MovieDetail.css';

const MovieDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const { isAuthenticated, user } = useSelector((state) => state.auth);
    const { currentMovie } = useSelector((state) => state.movies);

    const [movie, setMovie] = useState(null);
    const [reviews, setReviews] = useState([]);
    const [reviewStats, setReviewStats] = useState(null);
    const [userReview, setUserReview] = useState(null);

    const [loading, setLoading] = useState(true);
    const [reviewsLoading, setReviewsLoading] = useState(true);
    const [error, setError] = useState('');

    const [isInWatchlist, setIsInWatchlist] = useState(false);
    const [watchlistLoading, setWatchlistLoading] = useState(false);

    const [showReviewForm, setShowReviewForm] = useState(false);
    const [reviewsPage, setReviewsPage] = useState(1);
    const [reviewsFilter, setReviewsFilter] = useState('recent');

    useEffect(() => {
        if (id) {
            fetchMovieData();
            if (isAuthenticated && user?.id) {
                checkUserReview();
                checkWatchlistStatus();
            }
        }
    }, [id, isAuthenticated, user?.id]);

    const fetchMovieData = async () => {
        try {
            setLoading(true);
            setError('');

            const movieResult = await getMovieById(id);

            if (movieResult.success) {
                const movieData = movieResult.data;
                setMovie(movieData);
                dispatch(setCurrentMovie(movieData));

                // Fetch reviews separately for better UX
                fetchReviews();
            } else {
                setError(movieResult.message || 'Movie not found');
            }
        } catch (error) {
            console.error('Error fetching movie:', error);
            setError('Failed to load movie details');
        } finally {
            setLoading(false);
        }
    };

    const fetchReviews = async (page = 1, filter = 'recent') => {
        try {
            if (page === 1) setReviewsLoading(true);

            const sortBy = filter === 'recent' ? 'createdAt' :
                filter === 'rating' ? 'rating' : 'helpful';
            const sortOrder = filter === 'rating' ? 'desc' : 'desc';

            const reviewsResult = await getMovieReviews(id, {
                page,
                limit: 10,
                sortBy,
                sortOrder
            });

            if (reviewsResult.success) {
                const newReviews = reviewsResult.data.reviews || reviewsResult.data;

                if (page === 1) {
                    setReviews(newReviews);
                } else {
                    setReviews(prev => [...prev, ...newReviews]);
                }

                setReviewStats({
                    totalReviews: reviewsResult.data.totalReviews || newReviews.length,
                    averageRating: reviewsResult.data.averageRating || 0,
                    ratingDistribution: reviewsResult.data.ratingDistribution || {}
                });
            }
        } catch (error) {
            console.error('Error fetching reviews:', error);
        } finally {
            setReviewsLoading(false);
        }
    };

    const checkUserReview = async () => {
        try {
            const result = await getUserReviewForMovie(id, user.id);
            if (result.success && result.data) {
                setUserReview(result.data);
            }
        } catch (error) {
            console.error('Error checking user review:', error);
        }
    };

    const checkWatchlistStatus = async () => {
        try {
            const result = await checkWatchlistStatus(user.id, id);
            if (result.success) {
                setIsInWatchlist(result.data.isInWatchlist);
            }
        } catch (error) {
            console.error('Error checking watchlist status:', error);
        }
    };

    const handleWatchlistToggle = async () => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }

        setWatchlistLoading(true);
        try {
            let result;
            if (isInWatchlist) {
                result = await removeFromWatchlist(user.id, id);
            } else {
                result = await addToWatchlist(user.id, id);
            }

            if (result.success) {
                setIsInWatchlist(!isInWatchlist);
            }
        } catch (error) {
            console.error('Error toggling watchlist:', error);
        } finally {
            setWatchlistLoading(false);
        }
    };

    const handleReviewSubmitted = (newReview) => {
        setReviews(prev => [newReview, ...prev]);
        setUserReview(newReview);
        setShowReviewForm(false);

        // Update movie rating if provided
        if (newReview.movieAverageRating) {
            setMovie(prev => ({
                ...prev,
                averageRating: newReview.movieAverageRating
            }));
        }
    };

    const handleReviewsFilterChange = (filter) => {
        setReviewsFilter(filter);
        setReviewsPage(1);
        fetchReviews(1, filter);
    };

    const loadMoreReviews = () => {
        const nextPage = reviewsPage + 1;
        setReviewsPage(nextPage);
        fetchReviews(nextPage, reviewsFilter);
    };

    const formatRating = (rating) => {
        if (!rating) return 'N/A';
        return typeof rating === 'number' ? rating.toFixed(1) : rating;
    };

    const renderStars = (rating, size = 'medium') => {
        const stars = [];
        const fullStars = Math.floor(rating);
        const hasHalfStar = rating % 1 !== 0;

        for (let i = 0; i < 5; i++) {
            if (i < fullStars) {
                stars.push(
                    <span key={i} className={`star filled ${size}`}>★</span>
                );
            } else if (i === fullStars && hasHalfStar) {
                stars.push(
                    <span key={i} className={`star half ${size}`}>★</span>
                );
            } else {
                stars.push(
                    <span key={i} className={`star empty ${size}`}>☆</span>
                );
            }
        }

        return stars;
    };

    const renderRatingDistribution = () => {
        if (!reviewStats?.ratingDistribution) return null;

        const distribution = reviewStats.ratingDistribution;
        const total = reviewStats.totalReviews || 0;

        return (
            <div className="rating-distribution">
                <h4>Rating Distribution</h4>
                {[5, 4, 3, 2, 1].map(rating => {
                    const count = distribution[rating] || 0;
                    const percentage = total > 0 ? (count / total) * 100 : 0;

                    return (
                        <div key={rating} className="rating-bar">
                            <span className="rating-label">{rating}★</span>
                            <div className="bar-container">
                                <div
                                    className="bar-fill"
                                    style={{ width: `${percentage}%` }}
                                ></div>
                            </div>
                            <span className="rating-count">{count}</span>
                        </div>
                    );
                })}
            </div>
        );
    };

    if (loading) {
        return <PageLoader text="Loading movie details..." />;
    }

    if (error || !movie) {
        return (
            <div className="movie-detail-page">
                <div className="error-container">
                    <div className="error-content">
                        <h1>Movie Not Found</h1>
                        <p>{error || "The movie you're looking for doesn't exist."}</p>
                        <Link to="/movies" className="btn btn-primary">
                            Browse Movies
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="movie-detail-page">
            {/* Movie Header */}
            <div className="movie-header">
                <div className="movie-backdrop">
                    {movie.backdropUrl ? (
                        <img
                            src={movie.backdropUrl}
                            alt={`${movie.title} backdrop`}
                            className="backdrop-image"
                        />
                    ) : (
                        <div className="backdrop-placeholder"></div>
                    )}
                    <div className="backdrop-overlay"></div>
                </div>

                <div className="movie-hero">
                    <div className="movie-poster-container">
                        {movie.posterUrl ? (
                            <img
                                src={movie.posterUrl}
                                alt={`${movie.title} poster`}
                                className="movie-poster"
                            />
                        ) : (
                            <div className="poster-placeholder">
                                <span className="placeholder-icon">🎬</span>
                                <span className="placeholder-text">No Image</span>
                            </div>
                        )}
                    </div>

                    <div className="movie-info">
                        <div className="breadcrumb">
                            <Link to="/">Home</Link> ›
                            <Link to="/movies">Movies</Link> ›
                            <span>{movie.title}</span>
                        </div>

                        <h1 className="movie-title">{movie.title}</h1>

                        <div className="movie-meta">
                            {movie.genre && (
                                <span className="meta-item genre">{movie.genre}</span>
                            )}
                            {movie.releaseYear && (
                                <span className="meta-item year">{movie.releaseYear}</span>
                            )}
                            {movie.duration && (
                                <span className="meta-item duration">{movie.duration} min</span>
                            )}
                            {movie.language && (
                                <span className="meta-item language">{movie.language}</span>
                            )}
                        </div>

                        <div className="movie-rating">
                            <div className="rating-stars">
                                {renderStars(movie.averageRating || 0, 'large')}
                            </div>
                            <div className="rating-text">
                                <span className="rating-value">
                                    {formatRating(movie.averageRating)}
                                </span>
                                <span className="rating-count">
                                    {movie.reviewsCount ? `(${movie.reviewsCount} reviews)` : '(No reviews yet)'}
                                </span>
                            </div>
                        </div>

                        <div className="movie-actions">
                            <button
                                className={`watchlist-btn ${isInWatchlist ? 'added' : 'add'}`}
                                onClick={handleWatchlistToggle}
                                disabled={watchlistLoading || !isAuthenticated}
                                title={!isAuthenticated ? 'Login to add to watchlist' :
                                    isInWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
                            >
                                {watchlistLoading ? (
                                    <Loader size="small" color="white" />
                                ) : isInWatchlist ? (
                                    <>
                                        <span className="btn-icon">✓</span>
                                        In Watchlist
                                    </>
                                ) : (
                                    <>
                                        <span className="btn-icon">+</span>
                                        Add to Watchlist
                                    </>
                                )}
                            </button>

                            {isAuthenticated && !userReview && (
                                <button
                                    className="review-btn"
                                    onClick={() => setShowReviewForm(true)}
                                >
                                    <span className="btn-icon">✍️</span>
                                    Write Review
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Movie Details */}
            <div className="movie-content">
                <div className="content-main">
                    {/* Synopsis */}
                    <section className="movie-section">
                        <h2 className="section-title">Synopsis</h2>
                        <p className="movie-synopsis">
                            {movie.synopsis || 'No synopsis available for this movie.'}
                        </p>
                    </section>

                    {/* Cast & Crew */}
                    {(movie.director || movie.cast) && (
                        <section className="movie-section">
                            <h2 className="section-title">Cast & Crew</h2>
                            <div className="cast-crew">
                                {movie.director && (
                                    <div className="crew-item">
                                        <strong>Director:</strong> {movie.director}
                                    </div>
                                )}
                                {movie.cast && movie.cast.length > 0 && (
                                    <div className="crew-item">
                                        <strong>Cast:</strong> {Array.isArray(movie.cast) ?
                                            movie.cast.join(', ') : movie.cast}
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

                    {/* Reviews Section */}
                    <section className="reviews-section">
                        <div className="reviews-header">
                            <h2 className="section-title">
                                Reviews ({reviewStats?.totalReviews || 0})
                            </h2>

                            <div className="reviews-filters">
                                <button
                                    className={`filter-btn ${reviewsFilter === 'recent' ? 'active' : ''}`}
                                    onClick={() => handleReviewsFilterChange('recent')}
                                >
                                    Most Recent
                                </button>
                                <button
                                    className={`filter-btn ${reviewsFilter === 'rating' ? 'active' : ''}`}
                                    onClick={() => handleReviewsFilterChange('rating')}
                                >
                                    Highest Rated
                                </button>
                                <button
                                    className={`filter-btn ${reviewsFilter === 'helpful' ? 'active' : ''}`}
                                    onClick={() => handleReviewsFilterChange('helpful')}
                                >
                                    Most Helpful
                                </button>
                            </div>
                        </div>

                        {/* User's Review */}
                        {userReview && (
                            <div className="user-review-notice">
                                <h3>Your Review</h3>
                                <div className="user-review-preview">
                                    <div className="review-rating">
                                        {renderStars(userReview.rating)}
                                        <span className="rating-value">({userReview.rating}/5)</span>
                                    </div>
                                    <h4>{userReview.title}</h4>
                                    <p>{userReview.reviewText}</p>
                                    <small>
                                        Submitted on {new Date(userReview.createdAt).toLocaleDateString()}
                                    </small>
                                </div>
                            </div>
                        )}

                        {/* Review Form */}
                        {showReviewForm && (
                            <div className="review-form-container">
                                <ReviewForm
                                    movieId={movie.id}
                                    movieTitle={movie.title}
                                    onSubmitSuccess={handleReviewSubmitted}
                                    onCancel={() => setShowReviewForm(false)}
                                />
                            </div>
                        )}

                        {/* Reviews List */}
                        <div className="reviews-list">
                            {reviewsLoading ? (
                                <ReviewListLoader count={3} />
                            ) : reviews.length > 0 ? (
                                <>
                                    {reviews.map((review) => (
                                        <div key={review.id} className="review-item">
                                            <div className="review-header">
                                                <div className="reviewer-info">
                                                    <div className="reviewer-avatar">
                                                        {review.user?.profilePicture ? (
                                                            <img
                                                                src={review.user.profilePicture}
                                                                alt={review.user.username}
                                                            />
                                                        ) : (
                                                            <span className="avatar-placeholder">
                                                                {review.user?.username?.charAt(0).toUpperCase() || 'U'}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="reviewer-details">
                                                        <h4 className="reviewer-name">
                                                            {review.user?.username || 'Anonymous'}
                                                        </h4>
                                                        <p className="review-date">
                                                            {new Date(review.createdAt).toLocaleDateString()}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="review-rating">
                                                    {renderStars(review.rating)}
                                                    <span className="rating-value">({review.rating}/5)</span>
                                                </div>
                                            </div>

                                            <div className="review-content">
                                                <h3 className="review-title">{review.title}</h3>
                                                <p className="review-text">{review.reviewText}</p>

                                                {review.containsSpoilers && (
                                                    <div className="spoiler-warning">
                                                        ⚠️ This review contains spoilers
                                                    </div>
                                                )}

                                                <div className="review-actions">
                                                    {review.helpfulCount > 0 && (
                                                        <span className="helpful-count">
                                                            {review.helpfulCount} found this helpful
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {reviewStats && reviews.length < reviewStats.totalReviews && (
                                        <div className="load-more-container">
                                            <button
                                                className="btn btn-secondary"
                                                onClick={loadMoreReviews}
                                            >
                                                Load More Reviews
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="no-reviews">
                                    <div className="no-reviews-icon">📝</div>
                                    <h3>No Reviews Yet</h3>
                                    <p>Be the first to share your thoughts about this movie!</p>
                                    {isAuthenticated && !userReview && (
                                        <button
                                            className="btn btn-primary"
                                            onClick={() => setShowReviewForm(true)}
                                        >
                                            Write First Review
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {/* Sidebar */}
                <div className="content-sidebar">
                    {/* Rating Distribution */}
                    {renderRatingDistribution()}

                    {/* Movie Info */}
                    <div className="movie-info-card">
                        <h4>Movie Information</h4>
                        <div className="info-list">
                            {movie.genre && (
                                <div className="info-item">
                                    <strong>Genre:</strong> {movie.genre}
                                </div>
                            )}
                            {movie.releaseYear && (
                                <div className="info-item">
                                    <strong>Release Year:</strong> {movie.releaseYear}
                                </div>
                            )}
                            {movie.duration && (
                                <div className="info-item">
                                    <strong>Runtime:</strong> {movie.duration} minutes
                                </div>
                            )}
                            {movie.language && (
                                <div className="info-item">
                                    <strong>Language:</strong> {movie.language}
                                </div>
                            )}
                            {movie.country && (
                                <div className="info-item">
                                    <strong>Country:</strong> {movie.country}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MovieDetail;
