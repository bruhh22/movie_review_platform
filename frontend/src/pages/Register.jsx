// frontend/src/pages/Register.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { Loader } from '../components';
import { registerUser } from '../api';
import { loginStart, loginSuccess, loginFailure } from '../store/authSlice';
import './Register.css';

// Validation schema using Yup
const registerValidationSchema = Yup.object({
    username: Yup.string()
        .min(3, 'Username must be at least 3 characters')
        .max(30, 'Username cannot exceed 30 characters')
        .matches(
            /^[a-zA-Z0-9_]+$/,
            'Username can only contain letters, numbers, and underscores'
        )
        .required('Username is required'),
    email: Yup.string()
        .email('Please enter a valid email address')
        .required('Email is required'),
    firstName: Yup.string()
        .min(2, 'First name must be at least 2 characters')
        .max(50, 'First name cannot exceed 50 characters')
        .matches(/^[a-zA-Z\s]+$/, 'First name can only contain letters and spaces')
        .required('First name is required'),
    lastName: Yup.string()
        .min(2, 'Last name must be at least 2 characters')
        .max(50, 'Last name cannot exceed 50 characters')
        .matches(/^[a-zA-Z\s]+$/, 'Last name can only contain letters and spaces')
        .required('Last name is required'),
    password: Yup.string()
        .min(8, 'Password must be at least 8 characters')
        .max(100, 'Password cannot exceed 100 characters')
        .matches(
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
            'Password must contain at least one uppercase letter, one lowercase letter, and one number'
        )
        .required('Password is required'),
    confirmPassword: Yup.string()
        .oneOf([Yup.ref('password'), null], 'Passwords must match')
        .required('Please confirm your password'),
    agreeToTerms: Yup.boolean()
        .oneOf([true], 'You must accept the Terms of Service and Privacy Policy')
        .required('You must accept the Terms of Service and Privacy Policy'),
    subscribeNewsletter: Yup.boolean()
});

const Register = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const { isAuthenticated, loading } = useSelector((state) => state.auth);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [registerError, setRegisterError] = useState('');
    const [passwordStrength, setPasswordStrength] = useState(0);

    // Redirect if already authenticated
    useEffect(() => {
        if (isAuthenticated) {
            navigate('/', { replace: true });
        }
    }, [isAuthenticated, navigate]);

    const calculatePasswordStrength = (password) => {
        let strength = 0;

        // Length check
        if (password.length >= 8) strength += 1;
        if (password.length >= 12) strength += 1;

        // Character variety checks
        if (/[a-z]/.test(password)) strength += 1;
        if (/[A-Z]/.test(password)) strength += 1;
        if (/\d/.test(password)) strength += 1;
        if (/[^a-zA-Z\d]/.test(password)) strength += 1;

        return Math.min(strength, 5);
    };

    const getPasswordStrengthText = (strength) => {
        switch (strength) {
            case 0:
            case 1:
                return 'Very Weak';
            case 2:
                return 'Weak';
            case 3:
                return 'Fair';
            case 4:
                return 'Good';
            case 5:
                return 'Strong';
            default:
                return '';
        }
    };

    const getPasswordStrengthColor = (strength) => {
        switch (strength) {
            case 0:
            case 1:
                return '#dc3545';
            case 2:
                return '#fd7e14';
            case 3:
                return '#ffc107';
            case 4:
                return '#20c997';
            case 5:
                return '#28a745';
            default:
                return '#e9ecef';
        }
    };

    const handleSubmit = async (values, { setSubmitting, setFieldError, resetForm }) => {
        try {
            dispatch(loginStart());
            setRegisterError('');

            const result = await registerUser({
                username: values.username,
                email: values.email,
                firstName: values.firstName,
                lastName: values.lastName,
                password: values.password,
                confirmPassword: values.confirmPassword,
                subscribeNewsletter: values.subscribeNewsletter
            });

            if (result.success) {
                // Auto-login after successful registration
                dispatch(loginSuccess({
                    user: result.data.user,
                    token: result.data.token
                }));

                // Reset form
                resetForm();

                // Navigate to login with success message
                navigate('/login', {
                    state: {
                        message: 'Account created successfully! You have been logged in.'
                    },
                    replace: true
                });

            } else {
                dispatch(loginFailure(result.message));

                // Handle field-specific errors
                if (result.error?.validationErrors) {
                    Object.keys(result.error.validationErrors).forEach(field => {
                        setFieldError(field, result.error.validationErrors[field]);
                    });
                } else if (result.error?.field) {
                    setFieldError(result.error.field, result.message);
                } else {
                    setRegisterError(result.message);
                }
            }
        } catch (error) {
            console.error('Registration error:', error);
            const errorMessage = 'An unexpected error occurred. Please try again.';
            dispatch(loginFailure(errorMessage));
            setRegisterError(errorMessage);
        } finally {
            setSubmitting(false);
        }
    };

    const togglePasswordVisibility = (field) => {
        if (field === 'password') {
            setShowPassword(!showPassword);
        } else if (field === 'confirmPassword') {
            setShowConfirmPassword(!showConfirmPassword);
        }
    };

    const initialValues = {
        username: '',
        email: '',
        firstName: '',
        lastName: '',
        password: '',
        confirmPassword: '',
        agreeToTerms: false,
        subscribeNewsletter: false
    };

    return (
        <div className="register-page">
            <div className="register-container">
                <div className="register-header">
                    <div className="logo-section">
                        <Link to="/" className="logo-link">
                            <span className="logo-icon">🎬</span>
                            <span className="logo-text">MovieReview</span>
                        </Link>
                        <h1 className="register-title">Join Our Community!</h1>
                        <p className="register-subtitle">
                            Create your account and start discovering amazing movies, sharing reviews,
                            and connecting with fellow movie enthusiasts.
                        </p>
                    </div>
                </div>

                <div className="register-form-section">
                    <div className="form-container">
                        <div className="form-header">
                            <h2>Create Account</h2>
                            <p>Fill in your information to get started</p>
                        </div>

                        {/* Error Message */}
                        {registerError && (
                            <div className="alert alert-error">
                                <span className="alert-icon">⚠️</span>
                                {registerError}
                            </div>
                        )}

                        <Formik
                            initialValues={initialValues}
                            validationSchema={registerValidationSchema}
                            onSubmit={handleSubmit}
                        >
                            {({ isSubmitting, errors, touched, values, setFieldValue }) => (
                                <Form className="register-form">
                                    {/* Personal Information Section */}
                                    <div className="form-section">
                                        <h3 className="section-title">Personal Information</h3>

                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="firstName" className="form-label">
                                                    First Name <span className="required">*</span>
                                                </label>
                                                <div className="input-container">
                                                    <Field
                                                        type="text"
                                                        id="firstName"
                                                        name="firstName"
                                                        className={`form-input ${errors.firstName && touched.firstName ? 'error' : ''}`}
                                                        placeholder="Enter your first name"
                                                        autoComplete="given-name"
                                                    />
                                                    <span className="input-icon">👤</span>
                                                </div>
                                                <ErrorMessage name="firstName" component="div" className="error-message" />
                                            </div>

                                            <div className="form-group">
                                                <label htmlFor="lastName" className="form-label">
                                                    Last Name <span className="required">*</span>
                                                </label>
                                                <div className="input-container">
                                                    <Field
                                                        type="text"
                                                        id="lastName"
                                                        name="lastName"
                                                        className={`form-input ${errors.lastName && touched.lastName ? 'error' : ''}`}
                                                        placeholder="Enter your last name"
                                                        autoComplete="family-name"
                                                    />
                                                    <span className="input-icon">👤</span>
                                                </div>
                                                <ErrorMessage name="lastName" component="div" className="error-message" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Account Information Section */}
                                    <div className="form-section">
                                        <h3 className="section-title">Account Information</h3>

                                        <div className="form-group">
                                            <label htmlFor="username" className="form-label">
                                                Username <span className="required">*</span>
                                            </label>
                                            <div className="input-container">
                                                <Field
                                                    type="text"
                                                    id="username"
                                                    name="username"
                                                    className={`form-input ${errors.username && touched.username ? 'error' : ''}`}
                                                    placeholder="Choose a unique username"
                                                    autoComplete="username"
                                                />
                                                <span className="input-icon">@</span>
                                            </div>
                                            <ErrorMessage name="username" component="div" className="error-message" />
                                            <small className="input-help">
                                                Username can only contain letters, numbers, and underscores
                                            </small>
                                        </div>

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
                                    </div>

                                    {/* Security Section */}
                                    <div className="form-section">
                                        <h3 className="section-title">Security</h3>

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
                                                    placeholder="Create a strong password"
                                                    autoComplete="new-password"
                                                    onChange={(e) => {
                                                        setFieldValue('password', e.target.value);
                                                        setPasswordStrength(calculatePasswordStrength(e.target.value));
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    className="password-toggle"
                                                    onClick={() => togglePasswordVisibility('password')}
                                                    title={showPassword ? 'Hide password' : 'Show password'}
                                                >
                                                    {showPassword ? '🙈' : '👁️'}
                                                </button>
                                            </div>
                                            <ErrorMessage name="password" component="div" className="error-message" />

                                            {/* Password Strength Indicator */}
                                            {values.password && (
                                                <div className="password-strength">
                                                    <div className="strength-bar">
                                                        <div
                                                            className="strength-fill"
                                                            style={{
                                                                width: `${(passwordStrength / 5) * 100}%`,
                                                                backgroundColor: getPasswordStrengthColor(passwordStrength)
                                                            }}
                                                        ></div>
                                                    </div>
                                                    <span
                                                        className="strength-text"
                                                        style={{ color: getPasswordStrengthColor(passwordStrength) }}
                                                    >
                                                        {getPasswordStrengthText(passwordStrength)}
                                                    </span>
                                                </div>
                                            )}

                                            <small className="input-help">
                                                Password must be at least 8 characters with uppercase, lowercase, and numbers
                                            </small>
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="confirmPassword" className="form-label">
                                                Confirm Password <span className="required">*</span>
                                            </label>
                                            <div className="input-container">
                                                <Field
                                                    type={showConfirmPassword ? 'text' : 'password'}
                                                    id="confirmPassword"
                                                    name="confirmPassword"
                                                    className={`form-input ${errors.confirmPassword && touched.confirmPassword ? 'error' : ''}`}
                                                    placeholder="Confirm your password"
                                                    autoComplete="new-password"
                                                />
                                                <button
                                                    type="button"
                                                    className="password-toggle"
                                                    onClick={() => togglePasswordVisibility('confirmPassword')}
                                                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                                                >
                                                    {showConfirmPassword ? '🙈' : '👁️'}
                                                </button>
                                            </div>
                                            <ErrorMessage name="confirmPassword" component="div" className="error-message" />
                                        </div>
                                    </div>

                                    {/* Terms and Preferences */}
                                    <div className="form-section">
                                        <div className="checkbox-group">
                                            <Field
                                                type="checkbox"
                                                id="agreeToTerms"
                                                name="agreeToTerms"
                                                className="form-checkbox"
                                            />
                                            <label htmlFor="agreeToTerms" className="checkbox-label">
                                                <span className="checkbox-icon"></span>
                                                I agree to the{' '}
                                                <Link to="/terms" target="_blank" className="terms-link">
                                                    Terms of Service
                                                </Link>{' '}
                                                and{' '}
                                                <Link to="/privacy" target="_blank" className="terms-link">
                                                    Privacy Policy
                                                </Link>{' '}
                                                <span className="required">*</span>
                                            </label>
                                        </div>
                                        <ErrorMessage name="agreeToTerms" component="div" className="error-message" />

                                        <div className="checkbox-group">
                                            <Field
                                                type="checkbox"
                                                id="subscribeNewsletter"
                                                name="subscribeNewsletter"
                                                className="form-checkbox"
                                            />
                                            <label htmlFor="subscribeNewsletter" className="checkbox-label">
                                                <span className="checkbox-icon"></span>
                                                Subscribe to our newsletter for movie recommendations and updates
                                            </label>
                                        </div>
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
                                                <span>Creating Account...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="btn-icon">🚀</span>
                                                <span>Create Account</span>
                                            </>
                                        )}
                                    </button>

                                    {/* Sign In Link */}
                                    <div className="form-footer">
                                        <p className="signin-text">
                                            Already have an account?{' '}
                                            <Link to="/login" className="signin-link">
                                                Sign in here
                                            </Link>
                                        </p>
                                    </div>
                                </Form>
                            )}
                        </Formik>
                    </div>
                </div>
            </div>

            {/* Benefits Section */}
            <div className="benefits-section">
                <div className="benefits-container">
                    <h3>What You'll Get</h3>
                    <div className="benefits-grid">
                        <div className="benefit-card">
                            <div className="benefit-icon">🎯</div>
                            <h4>Personalized Recommendations</h4>
                            <p>Get movie suggestions based on your viewing history and ratings.</p>
                        </div>
                        <div className="benefit-card">
                            <div className="benefit-icon">📝</div>
                            <h4>Write & Read Reviews</h4>
                            <p>Share your thoughts and discover what others think about movies.</p>
                        </div>
                        <div className="benefit-card">
                            <div className="benefit-icon">📚</div>
                            <h4>Custom Watchlists</h4>
                            <p>Create and manage lists of movies you want to watch.</p>
                        </div>
                        <div className="benefit-card">
                            <div className="benefit-icon">🏆</div>
                            <h4>Achievement System</h4>
                            <p>Earn badges and achievements for your movie watching journey.</p>
                        </div>
                        <div className="benefit-card">
                            <div className="benefit-icon">👥</div>
                            <h4>Community Features</h4>
                            <p>Follow other users and see their reviews and recommendations.</p>
                        </div>
                        <div className="benefit-card">
                            <div className="benefit-icon">📱</div>
                            <h4>Mobile Friendly</h4>
                            <p>Access your movie data anywhere with our responsive design.</p>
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

export default Register;
