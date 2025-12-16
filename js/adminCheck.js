/* Lightweight admin-check helper with caching/dedupe.
   Exposes window.AdminOnlyTagCreationAdmin:
     - getCurrentUserId(): string|null
     - isUserAdmin(): Promise<boolean>
     - invalidateCache(): void
   Caching behavior:
     - Cache keyed by current user id.
     - TTL (default 30s). In-flight checks are deduped.
*/
(function () {
  const ADMIN_GROUP_NAMES = ['admin', 'admins'];
  const CACHE_TTL_MS = 30_000;

  const getCurrentUserId = () =>
    (window.OC?.getCurrentUser?.() ?? window.OC?.currentUser) ||
    (() => {
      const m = document.cookie.match(/(?:^|;\s*)nc_username=([^;]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    })();

  const clientReportsAdmin = () =>
    (typeof window.OC?.isUserAdmin === 'function' ? window.OC.isUserAdmin() : null);

  async function fetchIsUserInAdminGroup(userId) {
    if (!userId) return false;
    try {
      const res = await fetch(
        `/ocs/v2.php/cloud/users/${encodeURIComponent(userId)}/groups?format=json`,
        {
          credentials: 'same-origin',
          headers: { 'OCS-APIREQUEST': 'true', 'Accept': 'application/json' }
        }
      );
      if (!res.ok) return false;
      const obj = await res.json();
      const groups = (obj?.ocs?.data) ?? [];
      return Array.isArray(groups) &&
        groups.map(g => (g || '').toLowerCase()).some(g => ADMIN_GROUP_NAMES.includes(g));
    } catch (e) {
      console.warn('AdminOnlyTagCreation: fetchIsUserInAdminGroup failed', e);
      return false;
    }
  }

  // Cache structure for current user: { userId, isAdmin, timeMs, promise (in-flight) }
  let cache = null;

  async function isUserAdmin() {
    const userId = getCurrentUserId();
    const now = Date.now();

    // Invalidate if user changed
    if (!cache || cache.userId !== userId) {
      cache = { userId, isAdmin: false, timeMs: 0, promise: null };
    }

    // If in-flight check exists, return it (dedupe)
    if (cache.promise) {
      return cache.promise;
    }

    // If cached and fresh, return
    if (cache.timeMs && (now - cache.timeMs) < CACHE_TTL_MS) {
      // fast path
      // log once for debugging clarity
      console.debug('AdminOnlyTagCreation: using cached admin-check', { userId: cache.userId, isAdmin: cache.isAdmin });
      return cache.isAdmin;
    }

    // Otherwise perform check (use client helper if available)
    const clientVal = clientReportsAdmin();
    if (clientVal !== null) {
      cache.isAdmin = !!clientVal;
      cache.timeMs = Date.now();
      console.log('AdminOnlyTagCreation: admin-check (client) user=', userId, ' isAdmin=', cache.isAdmin);
      return cache.isAdmin;
    }

    // Do network fetch; store promise so concurrent calls reuse it
    cache.promise = (async () => {
      try {
        const result = !!(await fetchIsUserInAdminGroup(userId));
        cache.isAdmin = result;
        cache.timeMs = Date.now();
        console.log('AdminOnlyTagCreation: admin-check (ocs) user=', userId, ' isAdmin=', cache.isAdmin);
        return cache.isAdmin;
      } catch (err) {
        console.warn('AdminOnlyTagCreation: admin-check error', err);
        cache.isAdmin = false;
        cache.timeMs = Date.now();
        return false;
      } finally {
        cache.promise = null;
      }
    })();

    return cache.promise;
  }

  function invalidateCache() {
    console.log('AdminOnlyTagCreation: admin-check cache invalidated (manual)');
    cache = null;
  }

  window.AdminOnlyTagCreation = window.AdminOnlyTagCreation || {};
  window.AdminOnlyTagCreation.isUserAdmin = isUserAdmin;
  window.AdminOnlyTagCreation.getCurrentUserId = getCurrentUserId;
  window.AdminOnlyTagCreation.invalidateCache = invalidateCache;
})();