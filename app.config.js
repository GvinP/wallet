// Extends app.json. EXPO_BASE_URL lets the web export live under a sub-path
// (GitHub Pages serves this repo at /<repo>/); native builds ignore it.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
