/* main.js
 *
 * Wiring for "Admin Only Tag Creation" app — simplified inline-style approach.
 *
 * Behavior:
 *  - When a div.systemtags-picker__input is added, set the visible label text:
 *      - "Search of create tag" for admins
 *      - "Search" for non-admins
 *  - When a ul.systemtags-picker__tags is added, hide the create button for non-admins
 *    by setting inline style `display: none`. For admins, remove the inline display so
 *    stylesheet rules determine the correct display.
 *
 * This version uses aria-hidden when hiding for accessibility and avoids pointer-events/visibility.
 *
 * Requirements:
 *  - js/adminCheck.js must expose window.AdminOnlyTagCreation with:
 *      - getCurrentUserId(): string|null
 *      - isUserAdmin(): Promise<boolean>
 *      - invalidateCache(): void   (optional)
 *  - js/elementAddedObserver.js must expose window.createElementAddedObserver
 */

(function () {
  const APP_TAG = 'AdminOnlyTagCreation';

  if (typeof window.createElementAddedObserver !== 'function') {
    console.error(`${APP_TAG}: createElementAddedObserver not found; ensure elementAddedObserver.js is loaded`);
    return;
  }
  if (!window.AdminOnlyTagCreation || typeof window.AdminOnlyTagCreation.isUserAdmin !== 'function') {
    console.error(`${APP_TAG}: admin helper not found; ensure adminCheck.js is loaded and exposes window.AdminOnlyTagCreation`);
    return;
  }

  // Handler for div.systemtags-picker__input - sets label text depending on admin
  async function onInputWrapperMatch(elements) {
    try {
      console.log(`${APP_TAG}.onInputWrapperMatch: matches=${elements.length}`);
      const isAdmin = await window.AdminOnlyTagCreation.isUserAdmin();
      
      for (const wrapper of elements) {
        const label = wrapper.querySelector('.input-field__label');
        if (!label) continue;

        if (isAdmin) {
          console.log(`${APP_TAG}.onInputWrapperMatch: set label text to 'Search or create tag' (admin user)`);
          label.textContent = 'Search or create tag';
          label.setAttribute('aria-label', 'Search or create tag');
        } else {
          console.log(`${APP_TAG}.onInputWrapperMatch:: set label text to 'Search' (non-admin user)`);
          label.textContent = 'Search';
          label.setAttribute('aria-label', 'Search');
        }
      }
    } catch (err) {
      console.error(`${APP_TAG}.onInputWrapperMatch: error`, err);
    }
  }

  // Handler for ul.systemtags-picker__tags - hide/restore create button depending on admin
  async function onTagListMatch(elements) {
    try {
      console.log(`${APP_TAG}.onTagListMatch: matches=${elements.length}`);
      const isAdmin = await window.AdminOnlyTagCreation.isUserAdmin();

      for (const ul of elements) {
        const lastLi = ul.querySelector('li:last-child');
        if (!lastLi) {
          console.log(`${APP_TAG}.onTagListMatch: last li not found, skipping`);
          continue;
        }

        if (isAdmin) {
          console.log(`${APP_TAG}.onTagListMatch: show create button (admin user)`);
          lastLi.style.removeProperty('display');
          lastLi.removeAttribute('aria-hidden');
        } else {
          console.log(`${APP_TAG}.onTagListMatch: hide create button (non-admin user)`);
          lastLi.style.setProperty('display', 'none');
          lastLi.setAttribute('aria-hidden', 'true');
        }
      }
    } catch (err) {
      console.error(`${APP_TAG}.onTagListMatch: error`, err);
    }
  }

  // Create observers directly
  const divObserver = window.createElementAddedObserver({
    selector: 'div.systemtags-picker__input',
    batchDelay: 60,
    onMatch: onInputWrapperMatch
  });
  divObserver.start();

  const ulObserver = window.createElementAddedObserver({
    selector: 'ul.systemtags-picker__tags',
    batchDelay: 60,
    onMatch: onTagListMatch
  });
  ulObserver.start();

  // Public handle for debugging / manual control
  window.AdminOnlyTagCreationMain = {
    divObserver,
    ulObserver,
    invalidateAdminCache: () => {
      if (window.AdminOnlyTagCreation?.invalidateCache) {
        window.AdminOnlyTagCreation.invalidateCache();
      }
    },
    runNow: () => { divObserver.runNow(); ulObserver.runNow(); }
  };

  console.log(`${APP_TAG}: main initialized (div + ul observers running)`);
})();