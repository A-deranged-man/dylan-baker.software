import '../css/site.css';
import '../css/partials/nav.css';
import LocomotiveScroll from 'locomotive-scroll';
import 'unpoly';

up.log.config.banner = false
up.log.disable();
up.migrate?.config && (up.migrate.config.logLevel = 'silent');

// =============================================================================
// Theme Colour Randomiser
// =============================================================================
const themeColours = [
    'var(--color-theme-mint)',
    'var(--color-theme-purple)',
    'var(--color-theme-orange)',
    'var(--color-theme-pink)',
    'var(--color-theme-blue)',
];

let pendingColour = null;
let currentColour = null;

/** Pick a random theme colour, guaranteed different from the current one. Pass apply=true to set it immediately. */
function randomiseThemeColour(apply = false) {
    const choices = themeColours.filter(c => c !== currentColour);
    pendingColour = choices[Math.floor(Math.random() * choices.length)];
    if (apply) applyPendingColour();
}

function applyPendingColour() {
    if (!pendingColour) return;
    currentColour = pendingColour;
    document.documentElement.style.setProperty('--color-theme-primary', pendingColour);
    pendingColour = null;
}
// =============================================================================
// State
// =============================================================================
let locoScroll = null;
/** @type {Array<{ destroy: () => void }>} */
let loadedPartials = [];

// Lazy loaders for partial CSS, keyed by file path. nav.css is excluded because
// it is imported statically above: the nav is on every page and must be styled
// on first paint. Add any other always-loaded partial CSS to the exclusions.
const partialStyles = import.meta.glob([
    '../css/partials/*.css',
    '!../css/partials/nav.css',
]);
// =============================================================================
// Partial Loader
// =============================================================================
/**
 * Scans the DOM for [data-partial="name"] elements and dynamically imports
 * js/partials/{name}.js if it exists, then calls init(locoScroll) on it.
 * Partials without a matching JS file are silently ignored.
 */
async function loadPartials() {
    const elements = document.querySelectorAll('[data-partial]');
    const seen = new Set();
    for (const el of elements) {
        const name = el.dataset.partial;
        if (!name || seen.has(name)) continue;
        seen.add(name);

        // Load partial CSS, if this partial has any
        partialStyles[`../css/partials/${name}.css`]?.();

        try {
            const mod = await import(`./partials/${name}.js`);
            if (typeof mod.init === 'function') {
                mod.init(locoScroll);
            }
            if (typeof mod.destroy === 'function') {
                loadedPartials.push(mod);
            }
        } catch {
            // No JS for this partial, that's fine.
        }
    }
}
function destroyPartials() {
    for (const mod of loadedPartials) {
        mod.destroy();
    }
    loadedPartials = [];
}
// =============================================================================
// Core Functions
// =============================================================================
async function initSite() {
    const container = document.querySelector('[data-scroll-container]');
    if (!container) return;
    locoScroll = new LocomotiveScroll({
        lenisOptions: {
            lerp: 0.1,
            duration: 1.2,
            smoothWheel: true,
        },
    });

    await loadPartials();
}
function destroySite() {
    destroyPartials();
    if (locoScroll) {
        locoScroll.destroy();
        locoScroll = null;
    }
}
// =============================================================================
// Initialize
// =============================================================================
document.addEventListener('DOMContentLoaded', () => {
    randomiseThemeColour(true);
    initSite();
});
// =============================================================================
// Unpoly Integration
// =============================================================================
up.fragment.config.mainTargets = ['#main-content'];

// Back/forward restores re-render `up.history.config.restoreTargets`, which
// defaults to ['body'] - NOT the main target. Without this, a restore swaps the
// whole <body>, the inserted handler below never sees #main-content, and the
// site is never re-initialised (no Locomotive, no partial JS, [data-anim]
// elements stay at opacity 0).
up.history.config.restoreTargets = [':main'];

// Queue a new colour on navigation - applied atomically when new content swaps in.
// up:link:follow covers clicks, up:location:restore covers back/forward.
up.on('up:link:follow', () => randomiseThemeColour());
up.on('up:location:restore', () => randomiseThemeColour());

up.on('up:fragment:inserted', (event) => {
    // Re-init whenever the main container is swapped, whether it is the
    // inserted fragment itself or inside it (e.g. a full-body swap).
    const fragment = event.target;
    if (!fragment.matches('#main-content') && !fragment.querySelector('#main-content')) return;
    requestAnimationFrame(() => {
        applyPendingColour();
        destroySite();
        initSite();
    });
});
