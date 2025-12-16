/* elementAddedObserver.js
 *
 * Generic "element added" observer utility.
 *
 * Usage:
 *   const obs = createElementAddedObserver({
 *     selector: 'div.my-widget',
 *     onMatch: (elements) => { ... }, // called only when one or more elements are present
 *     root: document,                  // optional
 *     batchDelay: 50,                  // optional coalescing delay (ms)
 *     observeOptions: { ... }          // optional MutationObserver options
 *   });
 *
 * API:
 *   obs.start();   // begin observing + do an initial run
 *   obs.stop();    // stop observing
 *   obs.runNow();  // trigger an immediate check (coalesced)
 *
 * Notes:
 * - onMatch is called with a snapshot Array<Element> and is only invoked when elements are found.
 * - The observer ignores the return value of onMatch. If onMatch returns a Promise, rejections are logged.
 * - Repeated identical match sets are suppressed (simple dedupe).
 * - This utility intentionally focuses on "added/present" semantics (we do NOT call onMatch with an empty array).
 */
(function () {
  function nodeListToArray(nodeList) { return nodeList ? Array.from(nodeList) : []; }

  function sameElements(prev = [], next = []) {
    if (prev.length !== next.length) return false;
    for (let i = 0; i < prev.length; i++) if (prev[i] !== next[i]) return false;
    return true;
  }

  function createElementAddedObserver({
    selector,
    root = document,
    onMatch = () => {},
    batchDelay = 50,
    observeOptions = { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] },
  } = {}) {
    if (!selector || typeof selector !== 'string') throw new Error('createElementAddedObserver: selector must be a non-empty string');
    if (typeof onMatch !== 'function') throw new Error('createElementAddedObserver: onMatch must be a function');

    let mo = null;
    let scheduled = false;
    let stopped = false;
    let lastMatches = [];

    async function run() {
      scheduled = false;
      if (stopped) return;

      // Defer until DOM is ready when observing the document root
      if (root === document && document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run, { once: true });
        return;
      }

      const found = nodeListToArray((root === document ? document : root).querySelectorAll(selector));

      // Only notify when something is present; skip empty results (we focus on "added/present")
      if (!found.length) {
        // Update lastMatches so that a subsequent addition will be seen as a change
        if (lastMatches.length !== 0) lastMatches = [];
        return;
      }

      // Suppress repeated identical match sets
      if (sameElements(lastMatches, found)) return;
      lastMatches = found.slice();

      try {
        // Call onMatch with a snapshot copy. We ignore the return value but surface rejections.
        const maybePromise = Promise.resolve().then(() => onMatch(found.slice()));
        maybePromise.catch(err => console.error('elementAddedObserver: onMatch rejected for selector', selector, err));
      } catch (err) {
        console.error('elementAddedObserver: onMatch error for selector', selector, err);
      }
    }

    function schedule() {
      if (scheduled || stopped) return;
      scheduled = true;
      setTimeout(() => run(), batchDelay);
    }

    function start() {
      stopped = false;
      try {
        mo = new MutationObserver((mutations) => {
          for (const m of mutations) {
            if ((m.type === 'childList' && m.addedNodes && m.addedNodes.length) || m.type === 'attributes') {
              schedule();
              break;
            }
          }
        });

        const observeTarget = (root === document ? document.body : root);
        if (!observeTarget) {
          document.addEventListener('DOMContentLoaded', () => {
            try { mo.observe(document.body, observeOptions); } catch (e) { /* ignore */ }
            schedule();
          }, { once: true });
        } else {
          mo.observe(observeTarget, observeOptions);
          schedule(); // initial coalesced run
        }

        console.debug('elementAddedObserver: started for selector', selector);
      } catch (e) {
        console.warn('elementAddedObserver: MutationObserver failed to start for selector', selector, e);
        document.addEventListener('DOMContentLoaded', run, { once: true });
      }
    }

    function stop() {
      stopped = true;
      scheduled = false;
      if (mo) {
        try { mo.disconnect(); } catch (e) {}
        mo = null;
      }
      console.debug('elementAddedObserver: stopped for selector', selector);
    }

    function runNow() {
      if (root === document && document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run, { once: true });
      } else {
        run();
      }
    }

    return { start, stop, runNow };
  }

  // Export factory with a clear name
  window.createElementAddedObserver = createElementAddedObserver;
})();