// frontend/src/store/authSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
    loginUser,
    registerUser,
    logoutUser,
    getUserProfile,
    updateUserProfile,
    refreshToken,
    checkAuthStatus
} from '../api/users';

// Async thunks for authentication actions
export const loginAsync = createAsyncThunk(
    'auth/login',
    async (credentials, { rejectWithValue }) => {
        try {
            const result = await loginUser(credentials);

            if (result.success) {
                // Store token in localStorage if "remember me" is checked
                if (credentials.rememberMe) {
                    localStorage.setItem('authToken', result.data.token);
                    localStorage.setItem('refreshToken', result.data.refreshToken);
                } else {
                    sessionStorage.setItem('authToken', result.data.token);
                    sessionStorage.setItem('refreshToken', result.data.refreshToken);
                }

                return {
                    user: result.data.user,
                    token: result.data.token,
                    refreshToken: result.data.refreshToken
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Login failed');
        }
    }
);

export const registerAsync = createAsyncThunk(
    'auth/register',
    async (userData, { rejectWithValue }) => {
        try {
            const result = await registerUser(userData);

            if (result.success) {
                // Auto-login after successful registration
                sessionStorage.setItem('authToken', result.data.token);
                sessionStorage.setItem('refreshToken', result.data.refreshToken);

                return {
                    user: result.data.user,
                    token: result.data.token,
                    refreshToken: result.data.refreshToken
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Registration failed');
        }
    }
);

export const logoutAsync = createAsyncThunk(
    'auth/logout',
    async (_, { getState, rejectWithValue }) => {
        try {
            const { auth } = getState();

            if (auth.token) {
                await logoutUser();
            }

            // Clear stored tokens
            localStorage.removeItem('authToken');
            localStorage.removeItem('refreshToken');
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('refreshToken');

            return null;
        } catch (error) {
            // Even if logout API fails, clear local storage
            localStorage.removeItem('authToken');
            localStorage.removeItem('refreshToken');
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('refreshToken');

            return null;
        }
    }
);

export const updateProfileAsync = createAsyncThunk(
    'auth/updateProfile',
    async ({ userId, profileData }, { rejectWithValue }) => {
        try {
            const result = await updateUserProfile(userId, profileData);

            if (result.success) {
                return result.data;
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Profile update failed');
        }
    }
);

export const refreshTokenAsync = createAsyncThunk(
    'auth/refreshToken',
    async (_, { getState, rejectWithValue }) => {
        try {
            const refreshToken =
                localStorage.getItem('refreshToken') ||
                sessionStorage.getItem('refreshToken');

            if (!refreshToken) {
                return rejectWithValue('No refresh token available');
            }

            const result = await refreshToken(refreshToken);

            if (result.success) {
                // Update stored tokens
                const storage = localStorage.getItem('authToken') ? localStorage : sessionStorage;
                storage.setItem('authToken', result.data.token);
                storage.setItem('refreshToken', result.data.refreshToken);

                return {
                    token: result.data.token,
                    refreshToken: result.data.refreshToken,
                    user: result.data.user
                };
            } else {
                return rejectWithValue(result.message);
            }
        } catch (error) {
            return rejectWithValue(error.message || 'Token refresh failed');
        }
    }
);

export const checkAuthAsync = createAsyncThunk(
    'auth/checkAuth',
    async (_, { rejectWithValue }) => {
        try {
            const token =
                localStorage.getItem('authToken') ||
                sessionStorage.getItem('authToken');

            if (!token) {
                return rejectWithValue('No token found');
            }

            const result = await checkAuthStatus();

            if (result.success) {
                return {
                    user: result.data.user,
                    token: token
                };
            } else {
                // Clear invalid token
                localStorage.removeItem('authToken');
                localStorage.removeItem('refreshToken');
                sessionStorage.removeItem('authToken');
                sessionStorage.removeItem('refreshToken');

                return rejectWithValue(result.message);
            }
        } catch (error) {
            // Clear invalid token
            localStorage.removeItem('authToken');
            localStorage.removeItem('refreshToken');
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('refreshToken');

            return rejectWithValue(error.message || 'Auth check failed');
        }
    }
);

// Initial state
const initialState = {
    // User data
    user: null,
    token: null,
    refreshToken: null,

    // Authentication status
    isAuthenticated: false,
    isInitialized: false, // Whether we've checked for existing auth

    // Loading states
    loading: false,
    loginLoading: false,
    registerLoading: false,
    profileUpdateLoading: false,

    // Error states
    error: null,
    loginError: null,
    registerError: null,
    profileUpdateError: null,

    // Last action timestamp (for session management)
    lastActivity: null,

    // User preferences (can be expanded)
    preferences: {
        theme: 'light',
        emailNotifications: true,
        pushNotifications: false
    }
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        // Synchronous actions
        clearError: (state) => {
            state.error = null;
            state.loginError = null;
            state.registerError = null;
            state.profileUpdateError = null;
        },

        clearLoginError: (state) => {
            state.loginError = null;
        },

        clearRegisterError: (state) => {
            state.registerError = null;
        },

        updateLastActivity: (state) => {
            state.lastActivity = new Date().toISOString();
        },

        updatePreferences: (state, action) => {
            state.preferences = {
                ...state.preferences,
                ...action.payload
            };
        },

        setInitialized: (state) => {
            state.isInitialized = true;
        },

        // For direct user updates (e.g., from profile picture upload)
        updateUserData: (state, action) => {
            if (state.user) {
                state.user = {
                    ...state.user,
                    ...action.payload
                };
            }
        },

        // Manual logout without API call (e.g., session timeout)
        forceLogout: (state) => {
            state.user = null;
            state.token = null;
            state.refreshToken = null;
            state.isAuthenticated = false;
            state.error = null;
            state.loginError = null;
            state.registerError = null;
            state.profileUpdateError = null;
            state.lastActivity = null;

            // Clear stored tokens
            localStorage.removeItem('authToken');
            localStorage.removeItem('refreshToken');
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('refreshToken');
        }
    },

    extraReducers: (builder) => {
        // Login
        builder
            .addCase(loginAsync.pending, (state) => {
                state.loginLoading = true;
                state.loading = true;
                state.loginError = null;
                state.error = null;
            })
            .addCase(loginAsync.fulfilled, (state, action) => {
                state.loginLoading = false;
                state.loading = false;
                state.user = action.payload.user;
                state.token = action.payload.token;
                state.refreshToken = action.payload.refreshToken;
                state.isAuthenticated = true;
                state.isInitialized = true;
                state.loginError = null;
                state.error = null;
                state.lastActivity = new Date().toISOString();
            })
            .addCase(loginAsync.rejected, (state, action) => {
                state.loginLoading = false;
                state.loading = false;
                state.loginError = action.payload;
                state.error = action.payload;
                state.isAuthenticated = false;
                state.isInitialized = true;
            });

        // Register
        builder
            .addCase(registerAsync.pending, (state) => {
                state.registerLoading = true;
                state.loading = true;
                state.registerError = null;
                state.error = null;
            })
            .addCase(registerAsync.fulfilled, (state, action) => {
                state.registerLoading = false;
                state.loading = false;
                state.user = action.payload.user;
                state.token = action.payload.token;
                state.refreshToken = action.payload.refreshToken;
                state.isAuthenticated = true;
                state.isInitialized = true;
                state.registerError = null;
                state.error = null;
                state.lastActivity = new Date().toISOString();
            })
            .addCase(registerAsync.rejected, (state, action) => {
                state.registerLoading = false;
                state.loading = false;
                state.registerError = action.payload;
                state.error = action.payload;
                state.isAuthenticated = false;
                state.isInitialized = true;
            });

        // Logout
        builder
            .addCase(logoutAsync.pending, (state) => {
                state.loading = true;
            })
            .addCase(logoutAsync.fulfilled, (state) => {
                state.loading = false;
                state.user = null;
                state.token = null;
                state.refreshToken = null;
                state.isAuthenticated = false;
                state.error = null;
                state.loginError = null;
                state.registerError = null;
                state.profileUpdateError = null;
                state.lastActivity = null;
            })
            .addCase(logoutAsync.rejected, (state, action) => {
                state.loading = false;
                // Still clear auth data even if logout API fails
                state.user = null;
                state.token = null;
                state.refreshToken = null;
                state.isAuthenticated = false;
                state.lastActivity = null;
            });

        // Profile Update
        builder
            .addCase(updateProfileAsync.pending, (state) => {
                state.profileUpdateLoading = true;
                state.profileUpdateError = null;
            })
            .addCase(updateProfileAsync.fulfilled, (state, action) => {
                state.profileUpdateLoading = false;
                state.user = action.payload;
                state.profileUpdateError = null;
                state.lastActivity = new Date().toISOString();
            })
            .addCase(updateProfileAsync.rejected, (state, action) => {
                state.profileUpdateLoading = false;
                state.profileUpdateError = action.payload;
            });

        // Token Refresh
        builder
            .addCase(refreshTokenAsync.pending, (state) => {
                state.loading = true;
            })
            .addCase(refreshTokenAsync.fulfilled, (state, action) => {
                state.loading = false;
                state.token = action.payload.token;
                state.refreshToken = action.payload.refreshToken;
                if (action.payload.user) {
                    state.user = action.payload.user;
                }
                state.isAuthenticated = true;
                state.lastActivity = new Date().toISOString();
            })
            .addCase(refreshTokenAsync.rejected, (state, action) => {
                state.loading = false;
                state.user = null;
                state.token = null;
                state.refreshToken = null;
                state.isAuthenticated = false;
                state.error = action.payload;

                // Clear stored tokens
                localStorage.removeItem('authToken');
                localStorage.removeItem('refreshToken');
                sessionStorage.removeItem('authToken');
                sessionStorage.removeItem('refreshToken');
            });

        // Auth Check
        builder
            .addCase(checkAuthAsync.pending, (state) => {
                if (!state.isInitialized) {
                    state.loading = true;
                }
            })
            .addCase(checkAuthAsync.fulfilled, (state, action) => {
                state.loading = false;
                state.user = action.payload.user;
                state.token = action.payload.token;
                state.isAuthenticated = true;
                state.isInitialized = true;
                state.error = null;
                state.lastActivity = new Date().toISOString();
            })
            .addCase(checkAuthAsync.rejected, (state, action) => {
                state.loading = false;
                state.user = null;
                state.token = null;
                state.refreshToken = null;
                state.isAuthenticated = false;
                state.isInitialized = true;
                state.error = action.payload;
            });
    }
});

// Export actions
export const {
    clearError,
    clearLoginError,
    clearRegisterError,
    updateLastActivity,
    updatePreferences,
    setInitialized,
    updateUserData,
    forceLogout
} = authSlice.actions;

// Selectors
export const selectAuth = (state) => state.auth;
export const selectUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectIsInitialized = (state) => state.auth.isInitialized;
export const selectAuthLoading = (state) => state.auth.loading;
export const selectLoginLoading = (state) => state.auth.loginLoading;
export const selectRegisterLoading = (state) => state.auth.registerLoading;
export const selectProfileUpdateLoading = (state) => state.auth.profileUpdateLoading;
export const selectAuthError = (state) => state.auth.error;
export const selectLoginError = (state) => state.auth.loginError;
export const selectRegisterError = (state) => state.auth.registerError;
export const selectProfileUpdateError = (state) => state.auth.profileUpdateError;
export const selectUserPreferences = (state) => state.auth.preferences;
export const selectLastActivity = (state) => state.auth.lastActivity;

// Compound selectors
export const selectAuthStatus = (state) => ({
    isAuthenticated: state.auth.isAuthenticated,
    isInitialized: state.auth.isInitialized,
    loading: state.auth.loading,
    user: state.auth.user
});

// Export reducer
export default authSlice.reducer;
