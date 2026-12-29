try {
  const choice = localStorage.getItem('jk_theme');
  if (choice === 'light' || (choice === 'system' && !matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.dataset.theme = 'light';
  }
} catch { /* Private browsing defaults to black. */ }
