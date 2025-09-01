// frontend/src/pages/Login.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { Loader } from '../components';
import { loginUser } from '../api';
import { loginStart, loginSuccess, loginFailure } from '../store/authSlice';
import './Login.css';

// Validation schema using Yup
const loginValidationSchema = Yup.object({
    email: Yup.string()
        .email('Please enter a valid email address')
        .required('Email is required'),
    password: Yup.string()
        .min(6, 'Password must be at least 6 characters')
        .required('Password is required'),
    rememberMe: Yup.boolean()
});

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch();

    const { isAuthenticated, loading, error } = useSelector((state) => state.auth);

    const [showPassword, setShowPassword] = useState(false);
    const [loginError, setLoginError] = useState('');
    const [loginSuccess, setLoginSuccess] = useState('');

    // Redirect if already authenticated
    useEffect(() => {
        if (isAuthenticated) {
            const from = location.state?.from?.pathname || '/';
            navigate(from, { replace: true });
        }
    }, [isAuthenticated, navigate, location]);

    // Check for success message from registration
    useEffect(() => {
        if (location.state?.message) {
            setLoginSuccess(location.state.message);
        }
    }, [location.state]);

    const handleSubmit = async (values, { setSubmitting, setFieldError, resetForm }) => {
        try {
            dispatch(loginStart());
            setLoginError('');
            setLoginSuccess('');

            const result = await loginUser({
                email: values.email,
                password: values.password,
                rememberMe: values.rememberMe
            });

            if (result.success) {
                dispatch(loginSuccess({
                    user: result.data.user,
                    token: result.data.token
                }));

                setLoginSuccess('Login successful! Redirecting...');

                // Reset form
                resetForm();

                // Redirect to intended page or dashboard
                const from = location.state?.from?.pathname || '/';
                setTimeout(() => {
                    navigate(from, { replace: true });
                }, 1000);

            } else {
                dispatch(loginFailure(result.message));

                // Handle specific field errors
                if (result.error?.field === 'email') {
                    setFieldError('email', result.message);
                } else if (result.error?.field === 'password') {
                    setFieldError('password', result.message);
                } else {
                    setLoginError(result.message);
                }
            }
        } catch (error) {
            console.error('Login error:', error);
            const errorMessage = 'An unexpected error occurred. Please try again.';
            dispatch(loginFailure(errorMessage));
            setLoginError(errorMessage);
        } finally {
            setSubmitting(false);
        }
    };

    const togglePasswordVisibility = () => {
        setShowPassword(!showPassword);
    };

    const initialValues = {
        email: '',
        password: '',
        rememberMe: false
    };

    return (
        <div className="login-page">
            <div className="login-container">
                <div className="login-header">
                    <div className="logo-section">
                        <Link to="/" className="logo-link">
                            <span className="logo-icon">🎬</span>
                            <span className="logo-text">MovieReview</span>
                        </Link>
                        <h1 className="login-title">Welcome Back!</h1>
                        <p className="login-subtitle">
                            Sign in to continue discovering amazing movies and sharing your reviews.
                        </p>
                    </div>
                </div>

                <div className="login-form-section">
                    <div className="form-container">
                        <div className="form-header">
                            <h2>Sign In</h2>
                            <p>Enter your credentials to access your account</p>
                        </div>

                        {/* Success Message */}
                        {loginSuccess && (
                            <div className="alert alert-success">
                                <span className="alert-icon">✅</span>
                                {loginSuccess}
                            </div>
                        )}

                        {/* Error Message */}
                        {(loginError || error) && (
                            <div className="alert alert-error">
                                <span className="alert-icon">⚠️</span>
                                {loginError || error}
                            </div>
                        )}

                        <Formik
                            initialValues={initialValues}
                            validationSchema={loginValidationSchema}
                            onSubmit={handleSubmit}
                        >
                            {({ isSubmitting, errors, touched, values }) => (
                                <Form className="login-form">
                                    {/* Email Field */}
                                    <div className="form-group">
                                        <label htmlFor="email" className="form-label">
                                            Email Address <span className="required">*</span>
                                        </label>
                                        <div className="input-container">
                                            <Field
                                                type="email"
                                                id="email"
                                                name="email"
                                                className={`form-input ${errors.email && touched.email ? 'error' : ''}`}
                                                placeholder="Enter your email address"
                                                autoComplete="email"
                                            />
                                            <span className="input-icon">📧</span>
                                        </div>
                                        <ErrorMessage name="email" component="div" className="error-message" />
                                    </div>

                                    {/* Password Field */}
                                    <div className="form-group">
                                        <label htmlFor="password" className="form-label">
                                            Password <span className="required">*</span>
                                        </label>
                                        <div className="input-container">
                                            <Field
                                                type={showPassword ? 'text' : 'password'}
                                                id="password"
                                                name="password"
                                                className={`form-input ${errors.password && touched.password ? 'error' : ''}`}
                                                placeholder="Enter your password"
                                                autoComplete="current-password"
                                            />
                                            <button
                                                type="button"
                                                className="password-toggle"
                                                onClick={togglePasswordVisibility}
                                                title={showPassword ? 'Hide password' : 'Show password'}
                                            >
                                                {showPassword ? '🙈' : '👁️'}
                                            </button>
                                        </div>
                                        <ErrorMessage name="password" component="div" className="error-message" />
                                    </div>

                                    {/* Remember Me & Forgot Password */}
                                    <div className="form-options">
                                        <div className="checkbox-group">
                                            <Field
                                                type="checkbox"
                                                id="rememberMe"
                                                name="rememberMe"
                                                className="form-checkbox"
                                            />
                                            <label htmlFor="rememberMe" className="checkbox-label">
                                                <span className="checkbox-icon"></span>
                                                Remember me
                                            </label>
                                        </div>

                                        <Link to="/forgot-password" className="forgot-link">
                                            Forgot password?
                                        </Link>
                                    </div>

                                    {/* Submit Button */}
                                    <button
                                        type="submit"
                                        className="submit-btn"
                                        disabled={isSubmitting || loading}
                                    >
                                        {isSubmitting || loading ? (
                                            <>
                                                <Loader size="small" color="white" />
                                                <span>Signing In...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="btn-icon">🚀</span>
                                                <span>Sign In</span>
                                            </>
                                        )}
                                    </button>

                                    {/* Sign Up Link */}
                                    <div className="form-footer">
                                        <p className="signup-text">
                                            Don't have an account?{' '}
                                            <Link to="/register" className="signup-link">
                                                Create one here
                                            </Link>
                                        </p>
                                    </div>

                                    {/* Demo Credentials */}
                                    <div className="demo-section">
                                        <h4>Demo Credentials</h4>
                                        <div className="demo-credentials">
                                            <div className="demo-account">
                                                <strong>Demo User:</strong>
                                                <div className="demo-details">
                                                    <span>Email: demo@moviereview.com</span>
                                                    <span>Password: demo123</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </Form>
                            )}
                        </Formik>
                    </div>
                </div>
            </div>

            {/* Features Section */}
            <div className="features-section">
                <div className="features-container">
                    <h3>Why Join MovieReview?</h3>
                    <div className="features-grid">
                        <div className="feature-card">
                            <div className="feature-icon">🎬</div>
                            <h4>Discover Movies</h4>
                            <p>Browse through thousands of movies with detailed information and ratings.</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-icon">⭐</div>
                            <h4>Share Reviews</h4>
                            <p>Write detailed reviews and help others discover their next favorite film.</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-icon">📚</div>
                            <h4>Create Watchlists</h4>
                            <p>Keep track of movies you want to watch and organize your viewing plans.</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-icon">👥</div>
                            <h4>Connect with Fans</h4>
                            <p>Join a community of movie lovers and discover recommendations from others.</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Back to Home */}
            <div className="back-to-home">
                <Link to="/" className="home-link">
                    ← Back to Home
                </Link>
            </div>
        </div>
    );
};

export default Login;
s