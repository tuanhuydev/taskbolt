const appScope = require('./postcss-app-scope');

module.exports = {
  plugins: [
    require('@tailwindcss/postcss'),
    require('autoprefixer'),
    // Last, so it also sees the classes Tailwind generates. odx-render's own
    // CSS is left alone: its classes are all prefixed with `odx`.
    appScope({ app: 'taskbolt', exclude: /odx-render/ }),
  ],
};
