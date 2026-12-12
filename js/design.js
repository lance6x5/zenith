/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */
/* Design switch: Classic (the app folder) or New (new/). Both versions share the same saved data.
   The choice is kept on this device under localStorage 'zenith.design' ('classic' or 'new'); a first
   visit gets New. Loaded in the <head> of both versions, so a page that isn't the chosen design
   hands over before anything is drawn. location.replace keeps the Back button inside the chosen design.
   The <html> element says which version this is (data-design) and where the other one is (data-design-other). */
const Design = (() => {
  const KEY = 'zenith.design';
  const RESUME = 'zenith.resume'; // sessionStorage: the signed-in person, carried across a switch
  const root = document.documentElement;
  const here = root.dataset.design === 'new' ? 'new' : 'classic';
  const other = root.dataset.designOther;

  /** The stored choice, or null when storage can't be read (then no page ever redirects). */
  function chosen() {
    try { return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'new'; } catch (e) { return null; }
  }
  const goOther = () => location.replace(other + location.search + location.hash);

  const pick = chosen();
  if (pick && pick !== here && other) {
    root.style.visibility = 'hidden'; // no flash of the wrong design while the other one loads
    goOther();
  }

  const api = {
    here,
    /** Set by app.js: save, and return the signed-in person's id (or null) to carry across. */
    onLeave: null,
    /** Switch design now. */
    set(target) {
      target = target === 'new' ? 'new' : 'classic';
      try { localStorage.setItem(KEY, target); } catch (e) { /* not remembered; still switch this once */ }
      if (target === here) return;
      let id = null;
      try { id = api.onLeave ? api.onLeave() : null; } catch (e) { id = null; }
      try { if (id) sessionStorage.setItem(RESUME, id); } catch (e) { /* signs in again on the other side */ }
      goOther();
    },
    /** The person signed in before a switch, once (then forgotten). */
    takeResume() {
      try {
        const id = sessionStorage.getItem(RESUME);
        sessionStorage.removeItem(RESUME);
        return id;
      } catch (e) { return null; }
    },
  };

  // The switch markup lives in each index.html: <div class="design-switch"> with buttons data-design="classic|new".
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.design-switch [data-design]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.design === here));
      b.addEventListener('click', () => api.set(b.dataset.design));
    });
  });
  // Coming back with the browser's Back/Forward cache: follow a choice made since.
  window.addEventListener('pageshow', ev => {
    if (!ev.persisted) return;
    const now = chosen();
    if (now && now !== here && other) goOther();
    else root.style.visibility = '';
  });
  return api;
})();
