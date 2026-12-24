// Runs before the page is drawn, so a dark page never flashes white. 'auto' follows the phone or computer.
(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => { let t = null; try { t = localStorage.getItem('iut-tracker-theme'); } catch { /* storage closed */ } document.documentElement.dataset.theme = t === 'dark' || t === 'light' ? t : dark.matches ? 'dark' : 'light'; };
  apply(); dark.addEventListener('change', () => { apply(); dispatchEvent(new Event('themed')); }); addEventListener('theme', apply); addEventListener('storage', apply);
})();
