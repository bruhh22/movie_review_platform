// frontend/src/pages/Profile.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { MovieCard, Loader, PageLoader, MovieListLoader } from '../components';
import {
    getUserProfile,
    updateUserProfile,
    getUserWatchlist,
    getUserReviews,
    removeFromWatchlist,
    uploadProfilePicture,
    getUserStats
} from '../api';
import { updateUser } from '../store/authSlice';
import './Profile.css';

const Profile = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const { isAuthenticated, user } = useSelector((state) => state.auth);

    const [profile, setProfile] = useState(null);
    const [watchlist, setWatchlist] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [stats, setStats] = useState(null);

    const [loading, setLoading] = useState(true);
    const [watchlistLoading, setWatchlistLoading] = useState(true);
    const [reviewsLoading, setReviewsLoading] = useState(true);
    const [error, setError] = useState('');

    const [activeTab, setActiveTab] = useState('overview');
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);

    const [profilePictureFile, setProfilePictureFile] = useState(null);
    const [uploadingPicture, setUploadingPicture] = useState(false);

    // Redirect if not authenticated
    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }
    }, [isAuthenticated, navigate]);

    // Fetch profile data on component mount
    useEffect(() => {
        if (isAuthenticated && user?.id) {
            fetchProfileData();
        }
    }, [isAuthenticated, user?.id]);

    const fetchProfileData = async () => {
        try {
            setLoading(true);
            setError('');

            // Fetch all profile data in parallel
            const [profileResult, statsResult, watchlistResult, reviewsResult] = await Promise.all([
                getUserProfile(user.id),
                getUserStats(user.id),
                getUserWatchlist(user.id, { page: 1, limit: 20 }),
                getUserReviews(user.id, { page: 1, limit: 10, sortBy: 'createdAt', sortOrder: 'desc' })
            ]);

            // Handle profile data
            if (profileResult.success) {
                setProfile(profileResult.data);
                setEditForm({
                    username: profileResult.data.username || '',
                    email: profileResult.data.email || '',
                    firstName: profileResult.data.firstName || '',
                    lastName: profileResult.data.lastName || '',
                    bio: profileResult.data.bio || ''
                });
            } else {
                setError('Failed to load profile data');
            }

            // Handle stats
            if (statsResult.success) {
                setStats(statsResult.data);
            }

            // Handle watchlist
            if (watchlistResult.success) {
                setWatchlist(watchlistResult.data.watchlist || watchlistResult.data);
            }
            setWatchlistLoading(false);

            // Handle reviews
            if (reviewsResult.success) {
                setReviews(reviewsResult.data.reviews || reviewsResult.data);
            }
            setReviewsLoading(false);

        } catch (error) {
            console.error('Error fetching profile data:', error);
            setError('Failed to load profile data');
        } finally {
            setLoading(false);
        }
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);

        try {
            const result = await updateUserProfile(user.id, editForm);

            if (result.success) {
                setProfile(result.data);
                dispatch(updateUser(result.data));
                setIsEditing(false);
            } else {
                setError(result.message || 'Failed to update profile');
            }
        } catch (error) {
            console.error('Error updating profile:', error);
            setError('Failed to update profile');
        } finally {
            setSaving(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setEditForm(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleProfilePictureChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Validate file type and size
            if (!file.type.startsWith('image/')) {
                setError('Please select an image file');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                setError('Image file must be less than 5MB');
                return;
            }
            setProfilePictureFile(file);
            uploadProfilePicture();
        }
    };

    const uploadProfilePicture = async () => {
        if (!profilePictureFile) return;

        setUploadingPicture(true);
        try {
            const result = await uploadProfilePicture(user.id, profilePictureFile);

            if (result.success) {
                setProfile(prev => ({
                    ...prev,
                    profilePicture: result.data.profilePicture
                }));
                dispatch(updateUser({
                    ...user,
                    profilePicture: result.data.profilePicture
                }));
                setProfilePictureFile(null);
            } else {
                setError(result.message || 'Failed to upload profile picture');
            }
        } catch (error) {
            console.error('Error uploading profile picture:', error);
            setError('Failed to upload profile picture');
        } finally {
            setUploadingPicture(false);
        }
    };

    const handleRemoveFromWatchlist = async (movieId) => {
        try {
            const result = await removeFromWatchlist(user.id, movieId);

            if (result.success) {
                setWatchlist(prev => prev.filter(item => item.movie?.id !== movieId));
            } else {
                setError(result.message || 'Failed to remove from watchlist');
            }
        } catch (error) {
            console.error('Error removing from watchlist:', error);
            setError('Failed to remove from watchlist');
        }
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const renderStars = (rating) => {
        const stars = [];
        for (let i = 0; i < 5; i++) {
            stars.push(
                <span key={i} className={`star ${i < rating ? 'filled' : 'empty'}`}>
                    ★
                </span>
            );
        }
        return stars;
    };

    if (loading) {
        return <PageLoader text="Loading profile..." />;
    }

    if (!isAuthenticated || !profile) {
        return (
            <div className="profile-page">
                <div className="error-container">
                    <h1>Profile Not Found</h1>
                    <p>Please log in to view your profile.</p>
                    <Link to="/login" className="btn btn-primary">
                        Go to Login
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="profile-page">
            {/* Profile Header */}
            <div className="profile-header">
                <div className="profile-header-content">
                    <div className="profile-avatar-section">
                        <div className="profile-avatar-container">
                            {profile.profilePicture ? (
                                <img
                                    src={profile.profilePicture}
                                    alt="Profile"
                                    className="profile-avatar"
                                />
                            ) : (
                                <div className="profile-avatar-placeholder">
                                    {profile.username?.charAt(0).toUpperCase() || 'U'}
                                </div>
                            )}

                            {uploadingPicture && (
                                <div className="avatar-overlay">
                                    <Loader size="small" color="white" />
                                </div>
                            )}

                            <div className="avatar-upload">
                                <input
                                    type="file"
                                    id="profile-picture"
                                    accept="image/*"
                                    onChange={handleProfilePictureChange}
                                    className="avatar-input"
                                />
                                <label htmlFor="profile-picture" className="avatar-upload-btn">
                                    📷
                                </label>
                            </div>
                        </div>
                    </div>

                    <div className="profile-info">
                        <h1 className="profile-name">
                            {profile.firstName && profile.lastName
                                ? `${profile.firstName} ${profile.lastName}`
                                : profile.username
                            }
                        </h1>
                        <p className="profile-username">@{profile.username}</p>

                        {profile.bio && (
                            <p className="profile-bio">{profile.bio}</p>
                        )}

                        <div className="profile-meta">
                            <span className="meta-item">
                                📅 Member since {formatDate(profile.joinDate || profile.createdAt)}
                            </span>
                        </div>

                        <div className="profile-actions">
                            <button
                                className="btn btn-primary"
                                onClick={() => setIsEditing(true)}
                            >
                                Edit Profile
                            </button>
                        </div>
                    </div>

                    {/* Stats Cards */}
                    <div className="profile-stats">
                        <div className="stat-card">
                            <div className="stat-number">{stats?.totalReviews || 0}</div>
                            <div className="stat-label">Reviews</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-number">{watchlist.length}</div>
                            <div className="stat-label">Watchlist</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-number">
                                {stats?.averageRating ? stats.averageRating.toFixed(1) : 'N/A'}
                            </div>
                            <div className="stat-label">Avg Rating</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-number">{stats?.totalMoviesRated || 0}</div>
                            <div className="stat-label">Movies Rated</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Error Message */}
            {error && (
                <div className="error-banner">
                    <span className="error-icon">⚠️</span>
                    {error}
                    <button onClick={() => setError('')} className="close-error">
                        ×
                    </button>
                </div>
            )}

            {/* Edit Profile Modal */}
            {isEditing && (
                <div className="edit-modal-overlay">
                    <div className="edit-modal">
                        <div className="edit-modal-header">
                            <h2>Edit Profile</h2>
                            <button
                                className="close-modal"
                                onClick={() => setIsEditing(false)}
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleEditSubmit} className="edit-form">
                            <div className="form-group">
                                <label htmlFor="username">Username</label>
                                <input
                                    type="text"
                                    id="username"
                                    name="username"
                                    value={editForm.username}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="email">Email</label>
                                <input
                                    type="email"
                                    id="email"
                                    name="email"
                                    value={editForm.email}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="firstName">First Name</label>
                                    <input
                                        type="text"
                                        id="firstName"
                                        name="firstName"
                                        value={editForm.firstName}
                                        onChange={handleInputChange}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="lastName">Last Name</label>
                                    <input
                                        type="text"
                                        id="lastName"
                                        name="lastName"
                                        value={editForm.lastName}
                                        onChange={handleInputChange}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="bio">Bio</label>
                                <textarea
                                    id="bio"
                                    name="bio"
                                    value={editForm.bio}
                                    onChange={handleInputChange}
                                    rows={3}
                                    maxLength={300}
                                    placeholder="Tell us about yourself..."
                                />
                                <small className="char-count">
                                    {editForm.bio.length}/300 characters
                                </small>
                            </div>

                            <div className="form-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setIsEditing(false)}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <>
                                            <Loader size="small" color="white" />
                                            Saving...
                                        </>
                                    ) : (
                                        'Save Changes'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Profile Content Tabs */}
            <div className="profile-content">
                <div className="profile-tabs">
                    <button
                        className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                        onClick={() => setActiveTab('overview')}
                    >
                        📊 Overview
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
                        onClick={() => setActiveTab('reviews')}
                    >
                        ⭐ My Reviews ({reviews.length})
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'watchlist' ? 'active' : ''}`}
                        onClick={() => setActiveTab('watchlist')}
                    >
                        📚 Watchlist ({watchlist.length})
                    </button>
                </div>

                <div className="tab-content">
                    {/* Overview Tab */}
                    {activeTab === 'overview' && (
                        <div className="overview-tab">
                            <div className="overview-grid">
                                {/* Recent Reviews */}
                                <div className="overview-section">
                                    <h3>Recent Reviews</h3>
                                    {reviewsLoading ? (
                                        <div className="loading-container">
                                            <Loader size="medium" text="Loading reviews..." />
                                        </div>
                                    ) : reviews.length > 0 ? (
                                        <div className="recent-reviews">
                                            {reviews.slice(0, 3).map((review) => (
                                                <div key={review.id} className="review-preview">
                                                    <Link to={`/movies/${review.movie?.id}`} className="review-movie">
                                                        <strong>{review.movie?.title}</strong>
                                                    </Link>
                                                    <div className="review-rating">
                                                        {renderStars(review.rating)}
                                                        <span>({review.rating}/5)</span>
                                                    </div>
                                                    <p className="review-snippet">
                                                        {review.reviewText.length > 100
                                                            ? `${review.reviewText.substring(0, 100)}...`
                                                            : review.reviewText
                                                        }
                                                    </p>
                                                    <small className="review-date">
                                                        {formatDate(review.createdAt)}
                                                    </small>
                                                </div>
                                            ))}
                                            {reviews.length > 3 && (
                                                <button
                                                    className="view-all-btn"
                                                    onClick={() => setActiveTab('reviews')}
                                                >
                                                    View All Reviews →
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="empty-state">
                                            <p>No reviews yet</p>
                                            <Link to="/movies" className="btn btn-primary btn-small">
                                                Browse Movies
                                            </Link>
                                        </div>
                                    )}
                                </div>

                                {/* Watchlist Preview */}
                                <div className="overview-section">
                                    <h3>Watchlist Preview</h3>
                                    {watchlistLoading ? (
                                        <div className="loading-container">
                                            <Loader size="medium" text="Loading watchlist..." />
                                        </div>
                                    ) : watchlist.length > 0 ? (
                                        <div className="watchlist-preview">
                                            <div className="watchlist-grid">
                                                {watchlist.slice(0, 4).map((item) => (
                                                    <div key={item.movie?.id} className="watchlist-item">
                                                        <Link to={`/movies/${item.movie?.id}`}>
                                                            <img
                                                                src={item.movie?.posterUrl}
                                                                alt={item.movie?.title}
                                                                className="watchlist-poster"
                                                            />
                                                        </Link>
                                                    </div>
                                                ))}
                                            </div>
                                            {watchlist.length > 4 && (
                                                <button
                                                    className="view-all-btn"
                                                    onClick={() => setActiveTab('watchlist')}
                                                >
                                                    View Full Watchlist →
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="empty-state">
                                            <p>No movies in watchlist</p>
                                            <Link to="/movies" className="btn btn-primary btn-small">
                                                Discover Movies
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Reviews Tab */}
                    {activeTab === 'reviews' && (
                        <div className="reviews-tab">
                            {reviewsLoading ? (
                                <div className="loading-container">
                                    <Loader size="large" text="Loading your reviews..." />
                                </div>
                            ) : reviews.length > 0 ? (
                                <div className="reviews-list">
                                    {reviews.map((review) => (
                                        <div key={review.id} className="review-card">
                                            <div className="review-card-header">
                                                <Link
                                                    to={`/movies/${review.movie?.id}`}
                                                    className="review-movie-link"
                                                >
                                                    <h4>{review.movie?.title}</h4>
                                                </Link>
                                                <div className="review-rating">
                                                    {renderStars(review.rating)}
                                                    <span>({review.rating}/5)</span>
                                                </div>
                                            </div>

                                            <div className="review-card-content">
                                                <h3>{review.title}</h3>
                                                <p>{review.reviewText}</p>

                                                {review.containsSpoilers && (
                                                    <div className="spoiler-tag">⚠️ Contains Spoilers</div>
                                                )}

                                                <div className="review-meta">
                                                    <span>Reviewed on {formatDate(review.createdAt)}</span>
                                                    {review.helpfulCount > 0 && (
                                                        <span>{review.helpfulCount} found this helpful</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="empty-state large">
                                    <div className="empty-icon">⭐</div>
                                    <h3>No Reviews Yet</h3>
                                    <p>Start sharing your thoughts about movies you've watched!</p>
                                    <Link to="/movies" className="btn btn-primary">
                                        Browse Movies to Review
                                    </Link>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Watchlist Tab */}
                    {activeTab === 'watchlist' && (
                        <div className="watchlist-tab">
                            {watchlistLoading ? (
                                <MovieListLoader count={8} />
                            ) : watchlist.length > 0 ? (
                                <div className="watchlist-grid">
                                    {watchlist.map((item) => (
                                        <div key={item.movie?.id} className="watchlist-movie-card">
                                            <MovieCard
                                                movie={item.movie}
                                                size="medium"
                                                showWatchlistButton={false}
                                            />
                                            <div className="watchlist-actions">
                                                <small className="added-date">
                                                    Added {formatDate(item.dateAdded)}
                                                </small>
                                                <button
                                                    className="remove-btn"
                                                    onClick={() => handleRemoveFromWatchlist(item.movie?.id)}
                                                    title="Remove from watchlist"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="empty-state large">
                                    <div className="empty-icon">📚</div>
                                    <h3>Your Watchlist is Empty</h3>
                                    <p>Add movies you want to watch later to your watchlist!</p>
                                    <Link to="/movies" className="btn btn-primary">
                                        Discover Movies
                                    </Link>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Profile;
