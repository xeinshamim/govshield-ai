(function () {
  try {
    var saved =
      window.localStorage.getItem('govshield_theme_mode') ||
      window.localStorage.getItem('govshield_command_theme') ||
      window.localStorage.getItem('govshield_console_theme') ||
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
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#080C14' : '#F8FAFC');
    }
  } catch (_err) {
    // Storage unavailable in restricted browser context
  }
})();
