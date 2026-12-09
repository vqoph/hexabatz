import type { Preview } from '@storybook/react-vite';
import '../app/globals.css';
import { withAppProviders, withTheme } from './decorators';

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: 'centered',
    options: {
      storySort: {
        order: [
          'Design System',
          [
            'Introduction',
            'Gallery',
            'Foundations',
            'Components',
            'Patterns',
            'Navigation',
            'App Chrome',
            'App Domain',
          ],
        ],
      },
    },
  },
  globalTypes: {
    theme: {
      description: 'Color theme (`data-theme` on the document)',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  // withTheme outermost so data-theme wraps the provider tree
  decorators: [withTheme, withAppProviders],
};

export default preview;
