// frontend/src/App.jsx
// Movie Review Platform - Main Application Component

import React, { useEffect, useState, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';

// Redux actions and selectors
import {
  checkAuthAsync,
  selectIsAuthenticated,
  selectIsInitialized,
  selectAuthLoading,
  selectUser,
  updateLastActivity
} from './store/authSlice';

import { fetchGenresAsync } from './store/movieSlice';

// Components
import { Navbar, Footer, ScrollToTop, Loader } from './components';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import NotificationProvider from './components/NotificationProvider';
import ThemeProvider from './components/ThemeProvider';

// Pages - Lazy loaded for better performance
const Home = lazy(() => import('./pages/Home'));
const MovieList = lazy(() => import('./pages/MovieList'));
const MovieDetail = lazy(() => import('./pages/MovieDetail'));
const Profile = lazy(() => import('./pages/Profile'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));

// Admin pages (lazy loaded)
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminMovies = lazy(() => import('./pages/admin/AdminMovies'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));

// Static pages
const About = lazy(() => import('./pages/About'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Hooks
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { useTheme } from './hooks/useTheme';

// Utilities
import { trackPageView } from './utils/analytics';

// Styles
import './App.css';

// Page loading component
const PageLoader = ({ text = 'Loading page...' }) => (
  <div className="page-loader">
    <Loader size="large" text={text} showProgress={true} />
  </div>
);

// Network status banner
const NetworkStatusBanner = () => {
  const isOnline = useNetworkStatus();

  if (isOnline) return null;

  return (
    <div className="network-banner offline">
      <span className="network-icon">📡</span>
      You're currently offline. Some features may not work properly.
    </div>
  );
};

// Main App Component
function App() {
  const dispatch = useDispatch();
  const location = useLocation();

  // Redux selectors
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isInitialized = useSelector(selectIsInitialized);
  const authLoading = useSelector(selectAuthLoading);
  const user = useSelector(selectUser);

  // Local state
  const [appInitialized, setAppInitialized] = useState(false);
  const [appError, setAppError] = useState(null);

  // Custom hooks
  const { theme, toggleTheme } = useTheme();

  // Initialize app
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Check authentication status
        if (!isInitialized) {
          await dispatch(checkAuthAsync());
        }

        // Fetch genres for the app
        dispatch(fetchGenresAsync());

        // Mark app as initialized
        setAppInitialized(true);

        if (process.env.NODE_ENV === 'development') {
          console.log('✅ App initialized successfully');
        }
      } catch (error) {
        console.error('❌ App initialization failed:', error);
        setAppError('Failed to initialize the application');
        setAppInitialized(true); // Still allow app to load
      }
    };

    initializeApp();
  }, [dispatch, isInitialized]);

  // Track page views for analytics
  useEffect(() => {
    if (process.env.REACT_APP_ENABLE_ANALYTICS === 'true') {
      trackPageView(location.pathname + location.search);
    }
  }, [location]);

  // Update user activity on route changes
  useEffect(() => {
    if (isAuthenticated) {
      dispatch(updateLastActivity());
    }
  }, [location, isAuthenticated, dispatch]);

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.className = `theme-${theme}`;
  }, [theme]);

  // Handle app-level keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      // Global keyboard shortcuts
      if (event.ctrlKey || event.metaKey) {
        switch (event.key) {
          case 'k':
            event.preventDefault();
            // Focus search (implement search focus logic)
            const searchInput = document.querySelector('[data-search-input]');
            if (searchInput) searchInput.focus();
            break;
          case '/':
            event.preventDefault();
            // Focus main navigation
            const navElement = document.querySelector('[data-main-nav]');
            if (navElement) navElement.focus();
            break;
          default:
            break;
        }
      }

      // Escape key to close modals/overlays
      if (event.key === 'Escape') {
        // Dispatch close modal action if needed
        document.dispatchEvent(new CustomEvent('closeModals'));
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Show loading screen while app is initializing
  if (!appInitialized || (!isInitialized && authLoading)) {
    return (
      <div className="app-initializing">
        <div className="app-splash">
          <div className="splash-logo">
            <span className="logo-icon">🎬</span>
            <span className="logo-text">MovieReview</span>
          </div>
          <Loader
            size="large"
            text="Initializing your movie experience..."
            showProgress={true}
          />
          {appError && (
            <div className="splash-error">
              <p>{appError}</p>
              <button onClick={() => window.location.reload()}>
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`App theme-${theme}`} data-testid="app">
      <ThemeProvider theme={theme} toggleTheme={toggleTheme}>
        <NotificationProvider>
          <ErrorBoundary>
            {/* Scroll to top on route changes */}
            <ScrollToTop />

            {/* Network status banner */}
            <NetworkStatusBanner />

            {/* Skip to main content link for accessibility */}
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>

            {/* Navigation */}
            <Navbar />

            {/* Main content area */}
            <main id="main-content" className="main-content" role="main">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  {/* Public Routes */}
                  <Route
                    path="/"
                    element={<Home />}
                  />

                  <Route
                    path="/movies"
                    element={<MovieList />}
                  />

                  <Route
                    path="/movies/:id"
                    element={<MovieDetail />}
                  />

                  {/* Authentication Routes */}
                  <Route
                    path="/login"
                    element={
                      isAuthenticated ? (
                        <Navigate to="/" replace />
                      ) : (
                        <Login />
                      )
                    }
                  />

                  <Route
                    path="/register"
                    element={
                      isAuthenticated ? (
                        <Navigate to="/" replace />
                      ) : (
                        <Register />
                      )
                    }
                  />

                  {/* Protected User Routes */}
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/profile/:section"
                    element={
                      <ProtectedRoute>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />

                  {/* Admin Routes */}
                  {process.env.REACT_APP_ENABLE_ADMIN_DASHBOARD === 'true' && (
                    <>
                      <Route
                        path="/admin"
                        element={
                          <ProtectedRoute requireAdmin={true}>
                            <AdminDashboard />
                          </ProtectedRoute>
                        }
                      />

                      <Route
                        path="/admin/movies"
                        element={
                          <ProtectedRoute requireAdmin={true}>
                            <AdminMovies />
                          </ProtectedRoute>
                        }
                      />

                      <Route
                        path="/admin/users"
                        element={
                          <ProtectedRoute requireAdmin={true}>
                            <AdminUsers />
                          </ProtectedRoute>
                        }
                      />
                    </>
                  )}

                  {/* Static Pages */}
                  <Route
                    path="/about"
                    element={<About />}
                  />

                  <Route
                    path="/privacy"
                    element={<Privacy />}
                  />

                  <Route
                    path="/terms"
                    element={<Terms />}
                  />

                  {/* Search Results Route */}
                  <Route
                    path="/search"
                    element={<MovieList />}
                  />

                  {/* Catch-all route for 404 */}
                  <Route
                    path="/404"
                    element={<NotFound />}
                  />

                  <Route
                    path="*"
                    element={<Navigate to="/404" replace />}
                  />
                </Routes>
              </Suspense>
            </main>

            {/* Footer */}
            <Footer />

            {/* Development indicators */}
            {process.env.NODE_ENV === 'development' && (
              <div className="dev-indicators">
                <div className="dev-indicator auth">
                  Auth: {isAuthenticated ? '✅' : '❌'}
                </div>
                <div className="dev-indicator theme">
                  Theme: {theme}
                </div>
                <div className="dev-indicator user">
                  User: {user?.username || 'Guest'}
                </div>
              </div>
            )}
          </ErrorBoundary>
        </NotificationProvider>
      </ThemeProvider>
    </div>
  );
}

// Higher Order Component for route analytics
const withRouteAnalytics = (Component) => {
  return function WrappedComponent(props) {
    const location = useLocation();

    useEffect(() => {
      // Track route changes
      if (process.env.REACT_APP_ENABLE_ANALYTICS === 'true') {
        console.log('📊 Route changed:', location.pathname);
      }
    }, [location]);

    return <Component {...props} />;
  };
};

// Export wrapped App for analytics
export default withRouteAnalytics(App);

// Export unwrapped App for testing
export { App as UnwrappedApp };
