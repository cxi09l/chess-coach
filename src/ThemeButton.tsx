/** public/theme.js does the work, so the guide pages can share it. */
export default function ThemeButton() {
  return (
    <button type="button" className="theme" data-theme-switch aria-label="Switch between light and dark" title="Light or dark">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 2.8a7.2 7.2 0 0 1 0 14.4z" fill="currentColor" /></svg>
    </button>
  );
}
