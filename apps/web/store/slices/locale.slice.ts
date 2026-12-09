import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Locale } from '@/i18n/config';
import { defaultLocale } from '@/i18n/config';

interface LocaleState {
  current: Locale;
}

const initialState: LocaleState = {
  current: defaultLocale,
};

const localeSlice = createSlice({
  name: 'locale',
  initialState,
  reducers: {
    setLocale: (state, action: PayloadAction<Locale>) => {
      state.current = action.payload;
      if (typeof window !== 'undefined') {
        localStorage.setItem('locale', action.payload);
      }
    },
    initLocale: (state) => {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('locale') as Locale | null;
        if (saved) {
          state.current = saved;
        }
      }
    },
  },
});

export const { setLocale, initLocale } = localeSlice.actions;
export default localeSlice.reducer;
