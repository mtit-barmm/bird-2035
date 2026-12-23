import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import themeColors from './theme-colors.mjs';

export default {
  plugins: [tailwindcss(), themeColors(), autoprefixer()],
};
