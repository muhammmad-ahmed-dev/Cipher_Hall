// Sets the saved theme before the page paints, so night mode never flashes white.
// A file rather than an inline script, because the Content-Security-Policy allows scripts from this site only.
try {
  if (localStorage.getItem('cipherhall-theme') === 'dark') document.documentElement.dataset.theme = 'dark'
} catch {
  // Storage blocked: stay on the light theme.
}
