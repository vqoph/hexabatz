# i18n Module

This folder contains all internationalization (i18n) related code for the application.

## Structure

```
i18n/
├── locales/          # Translation files
│   ├── fr.json       # French translations
│   └── en.json       # English translations
├── components/       # i18n-related components
│   └── LanguageSwitcher.tsx
├── config.ts         # i18n configuration (locales, default locale)
├── hooks.ts          # Custom hooks for i18n
├── provider.tsx      # i18n Provider component
├── index.ts          # Main exports
└── README.md         # This file
```

## Usage

### Using translations in components

```tsx
import { useTranslations } from '@/i18n';

function MyComponent() {
  const t = useTranslations();

  return <div>{t('common.loading')}</div>;
}
```

### Switching languages

```tsx
import { LanguageSwitcher } from '@/i18n';

function Header() {
  return (
    <header>
      <LanguageSwitcher />
    </header>
  );
}
```

### Adding new translations

1. Add the key-value pairs to `locales/fr.json`
2. Add the corresponding translations to `locales/en.json`
3. Use the new key with `t('your.new.key')`

## Configuration

The locale is managed in Redux store (`store/slices/locale.slice.ts`) and persisted in localStorage.

- **Default locale**: French (`fr`)
- **Available locales**: French (`fr`), English (`en`)
- **No URL prefixes**: Locales are NOT reflected in URLs
