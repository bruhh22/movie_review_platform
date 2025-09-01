// frontend/src/components/Loader.jsx
import React from 'react';
import './Loader.css';

const Loader = ({
    size = 'medium', // 'small', 'medium', 'large'
    type = 'spinner', // 'spinner', 'dots', 'pulse', 'skeleton'
    text = '',
    color = 'primary', // 'primary', 'secondary', 'white'
    fullScreen = false,
    overlay = false
}) => {
    const renderSpinner = () => (
        <div className={`spinner ${size} ${color}`}>
            <div className="spinner-ring"></div>
        </div>
    );

    const renderDots = () => (
        <div className={`dots ${size} ${color}`}>
            <div className="dot"></div>
            <div className="dot"></div>
            <div className="dot"></div>
        </div>
    );

    const renderPulse = () => (
        <div className={`pulse ${size} ${color}`}>
            <div className="pulse-circle"></div>
        </div>
    );

    const renderSkeleton = () => (
        <div className={`skeleton ${size}`}>
            <div className="skeleton-line"></div>
            <div className="skeleton-line"></div>
            <div className="skeleton-line short"></div>
        </div>
    );

    const renderLoader = () => {
        switch (type) {
            case 'dots':
                return renderDots();
            case 'pulse':
                return renderPulse();
            case 'skeleton':
                return renderSkeleton();
            default:
                return renderSpinner();
        }
    };

    const loaderContent = (
        <div className={`loader-content ${size}`}>
            {renderLoader()}
            {text && <p className={`loader-text ${size} ${color}`}>{text}</p>}
        </div>
    );

    if (fullScreen) {
        return (
            <div className="loader-fullscreen">
                <div className="loader-fullscreen-content">
                    {loaderContent}
                </div>
            </div>
        );
    }

    if (overlay) {
        return (
            <div className="loader-overlay">
                {loaderContent}
            </div>
        );
    }

    return (
        <div className="loader-container">
            {loaderContent}
        </div>
    );
};

// Specialized loader components for common use cases
export const PageLoader = ({ text = 'Loading...' }) => (
    <Loader
        size="large"
        type="spinner"
        text={text}
        fullScreen={true}
        color="primary"
    />
);

export const ComponentLoader = ({ text = 'Loading...', overlay = false }) => (
    <Loader
        size="medium"
        type="spinner"
        text={text}
        overlay={overlay}
        color="primary"
    />
);

export const ButtonLoader = ({ text = 'Loading...' }) => (
    <Loader
        size="small"
        type="spinner"
        text={text}
        color="white"
    />
);

export const ContentLoader = () => (
    <Loader
        size="medium"
        type="skeleton"
    />
);

export const InlineLoader = ({ text = 'Loading...' }) => (
    <Loader
        size="small"
        type="dots"
        text={text}
        color="primary"
    />
);

// Movie-specific loaders
export const MovieCardLoader = () => (
    <div className="movie-card-loader">
        <div className="movie-card-skeleton">
            <div className="movie-poster-skeleton"></div>
            <div className="movie-info-skeleton">
                <div className="movie-title-skeleton"></div>
                <div className="movie-rating-skeleton"></div>
                <div className="movie-meta-skeleton"></div>
            </div>
        </div>
    </div>
);

export const MovieListLoader = ({ count = 8 }) => (
    <div className="movie-list-loader">
        {Array.from({ length: count }).map((_, index) => (
            <MovieCardLoader key={index} />
        ))}
    </div>
);

export const ReviewLoader = () => (
    <div className="review-loader">
        <div className="review-skeleton">
            <div className="review-header-skeleton">
                <div className="review-avatar-skeleton"></div>
                <div className="review-user-info-skeleton">
                    <div className="review-username-skeleton"></div>
                    <div className="review-date-skeleton"></div>
                </div>
                <div className="review-rating-skeleton"></div>
            </div>
            <div className="review-content-skeleton">
                <div className="review-title-skeleton"></div>
                <div className="review-text-skeleton"></div>
                <div className="review-text-skeleton"></div>
                <div className="review-text-skeleton short"></div>
            </div>
        </div>
    </div>
);

export const ReviewListLoader = ({ count = 3 }) => (
    <div className="review-list-loader">
        {Array.from({ length: count }).map((_, index) => (
            <ReviewLoader key={index} />
        ))}
    </div>
);

// Loading states for different data types
export const LoadingStates = {
    // Generic loaders
    SPINNER: (props) => <Loader type="spinner" {...props} />,
    DOTS: (props) => <Loader type="dots" {...props} />,
    PULSE: (props) => <Loader type="pulse" {...props} />,
    SKELETON: (props) => <Loader type="skeleton" {...props} />,

    // Page-level loaders
    PAGE: (text) => <PageLoader text={text} />,
    FULLSCREEN: (text) => <Loader fullScreen={true} text={text} size="large" />,

    // Component-level loaders
    COMPONENT: (text, overlay) => <ComponentLoader text={text} overlay={overlay} />,
    OVERLAY: (text) => <Loader overlay={true} text={text} />,

    // Inline loaders
    INLINE: (text) => <InlineLoader text={text} />,
    BUTTON: (text) => <ButtonLoader text={text} />,

    // Content-specific loaders
    MOVIES: (count) => <MovieListLoader count={count} />,
    MOVIE_CARD: () => <MovieCardLoader />,
    REVIEWS: (count) => <ReviewListLoader count={count} />,
    REVIEW: () => <ReviewLoader />,
    CONTENT: () => <ContentLoader />
};

export default Loader;
