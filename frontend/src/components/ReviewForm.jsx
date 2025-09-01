// frontend/src/components/ReviewForm.jsx
import React, { useState, useEffect } from 'react';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { useSelector } from 'react-redux';
import { addMovieReview, updateReview, getUserReviewForMovie } from '../api';
import './ReviewForm.css';

// Validation schema using Yup
const reviewValidationSchema = Yup.object({
    rating: Yup.number()
        .required('Rating is required')
        .min(1, 'Rating must be at least 1 star')
        .max(5, 'Rating cannot exceed 5 stars'),
    title: Yup.string()
        .required('Review title is required')
        .min(3, 'Title must be at least 3 characters')
        .max(100, 'Title cannot exceed 100 characters'),
    reviewText: Yup.string()
        .required('Review text is required')
        .min(10, 'Review must be at least 10 characters')
        .max(2000, 'Review cannot exceed 2000 characters'),
    containsSpoilers: Yup.boolean()
});

const ReviewForm = ({
    movieId,
    movieTitle,
    existingReview = null,
    onSubmitSuccess,
    onCancel,
    isEdit = false
}) => {
    const { isAuthenticated, user } = useSelector((state) => state.auth);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [submitSuccess, setSubmitSuccess] = useState('');
    const [userExistingReview, setUserExistingReview] = useState(null);
    const [checkingExistingReview, setCheckingExistingReview] = useState(true);

    // Initial form values
    const initialValues = {
        rating: existingReview?.rating || 5,
        title: existingReview?.title || '',
        reviewText: existingReview?.reviewText || '',
        containsSpoilers: existingReview?.containsSpoilers || false
    };

    // Check if user already has a review for this movie
    useEffect(() => {
        if (isAuthenticated && user?.id && movieId && !isEdit) {
            checkExistingReview();
        } else {
            setCheckingExistingReview(false);
        }
    }, [isAuthenticated, user?.id, movieId, isEdit]);

    const checkExistingReview = async () => {
        try {
            const result = await getUserReviewForMovie(movieId, user.id);
            if (result.success && result.data) {
                setUserExistingReview(result.data);
            }
        } catch (error) {
            console.error('Error checking existing review:', error);
        } finally {
            setCheckingExistingReview(false);
        }
    };

    const handleSubmit = async (values, { setSubmitting: setFormSubmitting, resetForm }) => {
        if (!isAuthenticated) {
            setSubmitError('You must be logged in to submit a review');
            return;
        }

        setSubmitting(true);
        setSubmitError('');
        setSubmitSuccess('');

        try {
            let result;

            if (isEdit && existingReview?.id) {
                // Update existing review
                result = await updateReview(existingReview.id, values);
            } else {
                // Create new review
                result = await addMovieReview(movieId, values);
            }

            if (result.success) {
                setSubmitSuccess(
                    isEdit
                        ? 'Review updated successfully!'
                        : 'Review submitted successfully!'
                );

                // Reset form if creating new review
                if (!isEdit) {
                    resetForm();
                }

                // Notify parent component
                if (onSubmitSuccess) {
                    onSubmitSuccess(result.data);
                }

                // Clear success message after 3 seconds
                setTimeout(() => {
                    setSubmitSuccess('');
                }, 3000);
            } else {
                setSubmitError(result.message || 'Failed to submit review');
            }
        } catch (error) {
            console.error('Review submission error:', error);
            setSubmitError('An unexpected error occurred. Please try again.');
        } finally {
            setSubmitting(false);
            setFormSubmitting(false);
        }
    };

    const renderStarRating = (rating, setFieldValue) => {
        const stars = [];

        for (let i = 1; i <= 5; i++) {
            stars.push(
                <button
                    key={i}
                    type="button"
                    className={`star-button ${i <= rating ? 'active' : ''}`}
                    onClick={() => setFieldValue('rating', i)}
                    onMouseEnter={(e) => {
                        // Add hover effect
                        const starButtons = e.target.parentNode.querySelectorAll('.star-button');
                        starButtons.forEach((star, index) => {
                            if (index < i) {
                                star.classList.add('hover');
                            } else {
                                star.classList.remove('hover');
                            }
                        });
                    }}
                    onMouseLeave={(e) => {
                        // Remove hover effect
                        const starButtons = e.target.parentNode.querySelectorAll('.star-button');
                        starButtons.forEach(star => star.classList.remove('hover'));
                    }}
                >
                    ★
                </button>
            );
        }

        return stars;
    };

    // Show loading if checking for existing review
    if (checkingExistingReview) {
        return (
            <div className="review-form-container">
                <div className="review-form-loading">
                    <div className="spinner"></div>
                    <p>Checking existing review...</p>
                </div>
            </div>
        );
    }

    // Show existing review message if user already reviewed and not editing
    if (userExistingReview && !isEdit) {
        return (
            <div className="review-form-container">
                <div className="existing-review-notice">
                    <h3>You've Already Reviewed This Movie</h3>
                    <p>You can only submit one review per movie. Here's your existing review:</p>
                    <div className="existing-review-preview">
                        <div className="review-rating">
                            {[...Array(5)].map((_, i) => (
                                <span key={i} className={`star ${i < userExistingReview.rating ? 'filled' : ''}`}>
                                    ★
                                </span>
                            ))}
                            <span className="rating-value">({userExistingReview.rating}/5)</span>
                        </div>
                        <h4>{userExistingReview.title}</h4>
                        <p>{userExistingReview.reviewText}</p>
                        <small>
                            Submitted on {new Date(userExistingReview.createdAt).toLocaleDateString()}
                        </small>
                    </div>
                </div>
            </div>
        );
    }

    // Don't render form if user is not authenticated
    if (!isAuthenticated) {
        return (
            <div className="review-form-container">
                <div className="auth-required-notice">
                    <h3>Login Required</h3>
                    <p>You must be logged in to submit a review.</p>
                    <button
                        className="login-button"
                        onClick={() => window.location.href = '/login'}
                    >
                        Go to Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="review-form-container">
            <div className="review-form-header">
                <h3>
                    {isEdit ? 'Edit Your Review' : `Write a Review for "${movieTitle}"`}
                </h3>
                <p className="review-form-subtitle">
                    Share your thoughts and help other movie lovers make informed decisions.
                </p>
            </div>

            {submitError && (
                <div className="alert alert-error">
                    <span className="alert-icon">⚠️</span>
                    {submitError}
                </div>
            )}

            {submitSuccess && (
                <div className="alert alert-success">
                    <span className="alert-icon">✅</span>
                    {submitSuccess}
                </div>
            )}

            <Formik
                initialValues={initialValues}
                validationSchema={reviewValidationSchema}
                onSubmit={handleSubmit}
                enableReinitialize={true}
            >
                {({ values, setFieldValue, isSubmitting, errors, touched }) => (
                    <Form className="review-form">
                        {/* Rating Field */}
                        <div className="form-group">
                            <label className="form-label">
                                Rating <span className="required">*</span>
                            </label>
                            <div className="star-rating-container">
                                <div className="star-rating">
                                    {renderStarRating(values.rating, setFieldValue)}
                                </div>
                                <span className="rating-text">
                                    {values.rating} out of 5 stars
                                </span>
                            </div>
                            <ErrorMessage name="rating" component="div" className="error-message" />
                        </div>

                        {/* Review Title Field */}
                        <div className="form-group">
                            <label htmlFor="title" className="form-label">
                                Review Title <span className="required">*</span>
                            </label>
                            <Field
                                type="text"
                                id="title"
                                name="title"
                                className={`form-input ${errors.title && touched.title ? 'error' : ''}`}
                                placeholder="Give your review a catchy title..."
                                maxLength={100}
                            />
                            <div className="input-meta">
                                <ErrorMessage name="title" component="span" className="error-message" />
                                <span className="character-count">{values.title.length}/100</span>
                            </div>
                        </div>

                        {/* Review Text Field */}
                        <div className="form-group">
                            <label htmlFor="reviewText" className="form-label">
                                Your Review <span className="required">*</span>
                            </label>
                            <Field
                                as="textarea"
                                id="reviewText"
                                name="reviewText"
                                className={`form-textarea ${errors.reviewText && touched.reviewText ? 'error' : ''}`}
                                placeholder="Write your detailed review here... What did you like or dislike about the movie?"
                                rows={6}
                                maxLength={2000}
                            />
                            <div className="input-meta">
                                <ErrorMessage name="reviewText" component="span" className="error-message" />
                                <span className="character-count">{values.reviewText.length}/2000</span>
                            </div>
                        </div>

                        {/* Spoilers Checkbox */}
                        <div className="form-group">
                            <div className="checkbox-group">
                                <Field
                                    type="checkbox"
                                    id="containsSpoilers"
                                    name="containsSpoilers"
                                    className="form-checkbox"
                                />
                                <label htmlFor="containsSpoilers" className="checkbox-label">
                                    <span className="checkbox-icon"></span>
                                    This review contains spoilers
                                </label>
                            </div>
                            <p className="checkbox-help">
                                Check this if your review reveals important plot points or surprises.
                            </p>
                        </div>

                        {/* Submit Buttons */}
                        <div className="form-actions">
                            {onCancel && (
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={onCancel}
                                    disabled={submitting || isSubmitting}
                                >
                                    Cancel
                                </button>
                            )}
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={submitting || isSubmitting}
                            >
                                {submitting || isSubmitting ? (
                                    <>
                                        <span className="btn-spinner"></span>
                                        {isEdit ? 'Updating...' : 'Submitting...'}
                                    </>
                                ) : (
                                    <>
                                        <span className="btn-icon">📝</span>
                                        {isEdit ? 'Update Review' : 'Submit Review'}
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Form Guidelines */}
                        <div className="form-guidelines">
                            <h4>Review Guidelines</h4>
                            <ul>
                                <li>Be honest and constructive in your feedback</li>
                                <li>Focus on the movie's content, not personal attacks</li>
                                <li>Mark spoilers appropriately to respect other viewers</li>
                                <li>Keep your language respectful and appropriate</li>
                            </ul>
                        </div>
                    </Form>
                )}
            </Formik>
        </div>
    );
};

export default ReviewForm;
