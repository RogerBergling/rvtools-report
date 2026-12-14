(function () {
  try {
    var stored = window.localStorage.getItem('rvtools-report-theme');
    var theme = stored === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f7fc' : '#070b14');
  } catch {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
