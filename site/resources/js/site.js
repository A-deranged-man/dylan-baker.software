import '../css/site.css';
import LocomotiveScroll from 'locomotive-scroll';
import 'unpoly';
import { gsap } from 'gsap';

// =============================================================================
// State
// =============================================================================
let locoScroll = null;
let isAnimating = false;
let heroScrolledOut = false;
let hero = null;
let heroSpacer = null;

// =============================================================================
// Core Functions
// =============================================================================

function initSite() {
    const container = document.querySelector('[data-scroll-container]');
    if (!container) return;

    locoScroll = new LocomotiveScroll({
        lenisOptions: {
            lerp: 0.1,
            duration: 1.2,
            smoothWheel: true,
        },
    });

    hero = document.querySelector('[data-hero-first]');
    if (hero) {
        setupHero();
    }
}

function setupHero() {
    // Make hero a fixed overlay covering the full viewport
    gsap.set(hero, {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100vh',
        zIndex: 10,
        y: 0,
    });

    // Insert a spacer so content after the hero starts below the hero area
    heroSpacer = document.createElement('div');
    heroSpacer.setAttribute('data-hero-spacer', '');
    heroSpacer.style.height = '100vh';
    hero.parentNode.insertBefore(heroSpacer, hero);

    // Lock scrolling while hero is covering the viewport
    locoScroll?.stop();

    window.addEventListener('wheel', handleWheel, { passive: false });
}

function handleWheel(e) {
    if (isAnimating) return;

    // Scrolling down while hero is visible → slide hero up and out
    if (!heroScrolledOut && e.deltaY > 0) {
        e.preventDefault();
        slideHeroOut();
        return;
    }

    // Scrolling up at the top of the page while hero is hidden → slide hero back in
    if (heroScrolledOut && window.scrollY <= 0 && e.deltaY < 0) {
        e.preventDefault();
        slideHeroIn();
        return;
    }
}

function slideHeroOut() {
    isAnimating = true;

    // Slide hero up and shrink spacer simultaneously so content rises with it
    gsap.to(hero, {
        y: '-100vh',
        duration: 0.8,
        ease: 'power2.inOut',
        onComplete: () => {
            heroScrolledOut = true;
            isAnimating = false;
            locoScroll?.start();
        },
    });

    gsap.to(heroSpacer, {
        height: 0,
        duration: 0.8,
        ease: 'power2.inOut',
    });
}

function slideHeroIn() {
    isAnimating = true;
    locoScroll?.stop();
    window.scrollTo(0, 0);

    // Restore spacer and slide hero back in simultaneously
    gsap.to(heroSpacer, {
        height: '100vh',
        duration: 0.8,
        ease: 'power2.inOut',
    });

    gsap.to(hero, {
        y: 0,
        duration: 0.8,
        ease: 'power2.inOut',
        onComplete: () => {
            heroScrolledOut = false;
            isAnimating = false;
        },
    });
}

function destroySite() {
    window.removeEventListener('wheel', handleWheel);

    if (locoScroll) {
        locoScroll.destroy();
        locoScroll = null;
    }

    if (hero) {
        gsap.set(hero, { clearProps: 'all' });
        hero = null;
    }

    if (heroSpacer) {
        heroSpacer.remove();
        heroSpacer = null;
    }

    isAnimating = false;
    heroScrolledOut = false;
}

// =============================================================================
// Initialize
// =============================================================================
document.addEventListener('DOMContentLoaded', initSite);

// =============================================================================
// Unpoly Integration
// =============================================================================
up.fragment.config.mainTargets = ['#main-content'];

up.on('up:fragment:destroyed', destroySite);

up.on('up:fragment:inserted', () => {
    requestAnimationFrame(() => {
        destroySite();
        initSite();
    });
});

