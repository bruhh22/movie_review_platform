// frontend/src/pages/index.js
// Central export file for all page components

export { default as Home } from './Home';
export { default as MovieList } from './MovieList';
export { default as MovieDetail } from './MovieDetail';
export { default as Profile } from './Profile';
export { default as Login } from './Login';
export { default as Register } from './Register';

// Re-export all pages as a single object for convenience
import Home from './Home';
import MovieList from './MovieList';
import MovieDetail from './MovieDetail';
import Profile from './Profile';
import Login from './Login';
import Register from './Register';

export const Pages = {
  Home,
  MovieList,
  MovieDetail,
  Profile,
  Login,
  Register
};
