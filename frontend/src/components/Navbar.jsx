// frontend/src/components/Navbar.jsx
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../store/authSlice';
import { logoutUser } from '../api';
import './Navbar.css';

const Navbar = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    // Get auth state from Redux store
    const { isAuthenticated, user } = useSelector((state) => state.auth);

    // State for mobile menu toggle
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    // Handle logout
    const handleLogout = async () => {
        setIsLoggingOut(true);
        try {
            await logoutUser();
            dispatch(logout());
            navigate('/');
            setIsMobileMenuOpen(false);
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            setIsLoggingOut(false);
        }
    };

    // Toggle mobile menu
    const toggleMobileMenu = () => {
        setIsMobileMenuOpen(!isMobileMenuOpen);
    };

    // Close mobile menu when clicking on a link
    const closeMobileMenu = () => {
        setIsMobileMenuOpen(false);
    };

    // Check if current path is active
    const isActivePath = (path) => {
        if (path === '/' && location.pathname === '/') return true;
        if (path !== '/' && location.pathname.startsWith(path)) return true;
        return false;
    };

    return (
        <nav className="navbar">
            <div className="navbar-container">
                {/* Logo */}
                <Link to="/" className="navbar-logo" onClick={closeMobileMenu}>
                    <span className="logo-icon">🎬</span>
                    <span className="logo-text">MovieReview</span>
                </Link>

                {/* Desktop Navigation Links */}
                <div className="navbar-menu">
                    <Link
                        to="/"
                        className={`navbar-link ${isActivePath('/') ? 'active' : ''}`}
                    >
                        Home
                    </Link>
                    <Link
                        to="/movies"
                        className={`navbar-link ${isActivePath('/movies') ? 'active' : ''}`}
                    >
                        Movies
                    </Link>

                    {isAuthenticated && (
                        <>
                            <Link
                                to="/profile"
                                className={`navbar-link ${isActivePath('/profile') ? 'active' : ''}`}
                            >
                                Profile
                            </Link>
                            <Link
                                to="/watchlist"
                                className={`navbar-link ${isActivePath('/watchlist') ? 'active' : ''}`}
                            >
                                Watchlist
                            </Link>
                        </>
                    )}
                </div>

                {/* User Actions */}
                <div className="navbar-actions">
                    {isAuthenticated ? (
                        <div className="user-menu">
                            <div className="user-info">
                                {user?.profilePicture ? (
                                    <img
                                        src={user.profilePicture}
                                        alt="Profile"
                                        className="user-avatar"
                                    />
                                ) : (
                                    <div className="user-avatar-placeholder">
                                        {user?.username?.charAt(0).toUpperCase() || 'U'}
                                    </div>
                                )}
                                <span className="username">
                                    {user?.username || 'User'}
                                </span>
                            </div>
                            <button
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                                className="logout-btn"
                            >
                                {isLoggingOut ? 'Logging out...' : 'Logout'}
                            </button>
                        </div>
                    ) : (
                        <div className="auth-links">
                            <Link
                                to="/login"
                                className={`auth-link ${isActivePath('/login') ? 'active' : ''}`}
                            >
                                Login
                            </Link>
                            <Link
                                to="/register"
                                className="auth-link register-btn"
                            >
                                Register
                            </Link>
                        </div>
                    )}
                </div>

                {/* Mobile Menu Toggle */}
                <button
                    className={`mobile-menu-toggle ${isMobileMenuOpen ? 'active' : ''}`}
                    onClick={toggleMobileMenu}
                    aria-label="Toggle mobile menu"
                >
                    <span className="hamburger-line"></span>
                    <span className="hamburger-line"></span>
                    <span className="hamburger-line"></span>
                </button>
            </div>

            {/* Mobile Menu Overlay */}
            {isMobileMenuOpen && (
                <>
                    <div className="mobile-menu-overlay" onClick={closeMobileMenu}></div>
                    <div className="mobile-menu">
                        <div className="mobile-menu-content">
                            <Link
                                to="/"
                                className={`mobile-menu-link ${isActivePath('/') ? 'active' : ''}`}
                                onClick={closeMobileMenu}
                            >
                                <span className="mobile-menu-icon">🏠</span>
                                Home
                            </Link>
                            <Link
                                to="/movies"
                                className={`mobile-menu-link ${isActivePath('/movies') ? 'active' : ''}`}
                                onClick={closeMobileMenu}
                            >
                                <span className="mobile-menu-icon">🎬</span>
                                Movies
                            </Link>

                            {isAuthenticated ? (
                                <>
                                    <Link
                                        to="/profile"
                                        className={`mobile-menu-link ${isActivePath('/profile') ? 'active' : ''}`}
                                        onClick={closeMobileMenu}
                                    >
                                        <span className="mobile-menu-icon">👤</span>
                                        Profile
                                    </Link>
                                    <Link
                                        to="/watchlist"
                                        className={`mobile-menu-link ${isActivePath('/watchlist') ? 'active' : ''}`}
                                        onClick={closeMobileMenu}
                                    >
                                        <span className="mobile-menu-icon">📚</span>
                                        Watchlist
                                    </Link>
                                    <div className="mobile-menu-divider"></div>
                                    <button
                                        onClick={handleLogout}
                                        disabled={isLoggingOut}
                                        className="mobile-menu-logout"
                                    >
                                        <span className="mobile-menu-icon">🚪</span>
                                        {isLoggingOut ? 'Logging out...' : 'Logout'}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <div className="mobile-menu-divider"></div>
                                    <Link
                                        to="/login"
                                        className={`mobile-menu-link ${isActivePath('/login') ? 'active' : ''}`}
                                        onClick={closeMobileMenu}
                                    >
                                        <span className="mobile-menu-icon">🔐</span>
                                        Login
                                    </Link>
                                    <Link
                                        to="/register"
                                        className="mobile-menu-link register"
                                        onClick={closeMobileMenu}
                                    >
                                        <span className="mobile-menu-icon">📝</span>
                                        Register
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                </>
            )}
        </nav>
    );
};

export default Navbar;
