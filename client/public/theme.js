// Puts the reader's theme on the page before anything is painted, so a dark page
// never flashes white first. The app takes over once it runs, by the same rule
// (src/context/ThemeContext.jsx): the choice stored under 'theme', else the
// device's own setting. A file rather than an inline script, so the
// Content-Security-Policy can keep script-src 'self'.
(function () {
  var theme;
  try { theme = localStorage.getItem('theme'); } catch (e) { /* storage blocked: follow the device */ }
  var system = !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (theme === 'dark' || (theme !== 'light' && system)) document.documentElement.classList.add('dark');
})();
