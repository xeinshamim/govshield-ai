(function () {
  try {
    var saved =
      window.localStorage.getItem('govshield_theme_mode') ||
      window.localStorage.getItem('govshield_corporate_theme');
    var prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme =
      saved === 'light'
        ? 'light'
        : saved === 'dark'
          ? 'dark'
          : saved === 'system'
            ? prefersDark
              ? 'dark'
              : 'light'
            : 'dark';
    var root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  } catch (_err) {
    // Storage unavailable in restricted browser context
  }
})();
