import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface User {
  id: string;
  email: string;
  name?: string;
  isSuperAdmin?: boolean;
}

interface UserState {
  user: User | null;
  isLoading: boolean;
}

const initialState: UserState = {
  user: null,
  isLoading: true, // Commence en loading pour permettre l'initialisation
};

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      state.isLoading = false;
      // Persister en localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(action.payload));
      }
    },
    clearUser: (state) => {
      state.user = null;
      state.isLoading = false;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('user');
        // Legacy cleanup (pre-httpOnly cookies)
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      }
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    // Initialiser depuis localStorage
    initializeUser: (state) => {
      if (typeof window !== 'undefined') {
        // One-shot migration: tokens moved to httpOnly cookies
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        const storedUser = localStorage.getItem('user');
        if (storedUser && storedUser !== 'undefined' && storedUser !== 'null') {
          try {
            state.user = JSON.parse(storedUser);
          } catch {
            // Si parsing échoue, nettoyer
            localStorage.removeItem('user');
          }
        }
      }
      state.isLoading = false;
    },
  },
});

export const { setUser, clearUser, setLoading, initializeUser } = userSlice.actions;
export default userSlice.reducer;
