---
id: c37dc45d-c8b3-4068-b356-d221aaf21a55
blueprint: project
title: 'Dylan Baker Software'
image:
  - dylan-baker-logo-compressed.svg
image_background_fill_colour: '#828282'
site_url: 'https://dylan-baker.software'
in_development: finished
excerpt: 'dylan-baker.software is my CMS-driven personal portfolio site built as a fully containerised Statamic application, designed around a clean separation between application code, infrastructure, and deployment concerns.'
seo_title: '@default'
seo_description: '@default'
seo_og_title: '@default'
seo_og_description: '@default'
seo_og_image: '@default'
seo_noindex: '@default'
seo_canonical_type: current
seo_nofollow: '@default'
seo_noarchive: '@default'
seo_nosnippet: '@default'
seo_noimageindex: '@default'
seo_json_ld: '@default'
updated_by: c2d413f6-b298-4606-bf1d-c32e976710b8
updated_at: 1797868977
---
The project is split into three main public-facing components:

- The platform repo containing configuration for the sites Docker images: ([DBS Laravel Platform](https://github.com/A-deranged-man/dbs-laravel-platform))

- The site repo itself, containing all of the code and content, using Statamic's git integration: ([dylan-baker.software (repo)](https://github.com/A-deranged-man/dylan-baker.software))

- A reverse proxy template repository containing the production-grade Nginx + TLS + routing configuration with sensitive configuration stripped out ([DBS Reverse Proxy](https://github.com/A-deranged-man/dbs-reverse-proxy-template))

The site itself is built using Laravel 13 with Statamic v6, running on PHP 8.5-FPM with a flat-file content model. Content is managed through Statamic collections and Bard-based page builder sections, allowing pages to be composed from dynamically resolved Antlers partials rather than static templates. The front-end is powered by Vite with Tailwind CSS, Unpoly, Locomotive Scroll and GSAP.

A key architectural decision in this system is the strict separation between application and infrastructure. The Statamic application runs inside a containerised environment with Nginx, PHP-FPM, and a Node-based Vite dev server, all connected through a shared Docker network. This is intentionally decoupled from the reverse proxy layer, which lives in a separate repository and is responsible for TLS termination, domain routing, certificate management, and environment isolation between production and staging domains.

The reverse proxy handles HTTPS enforcement via Certbot with Cloudflare DNS validation, global security and caching headers, and routing rules for multiple services and subdomains. In development mode it also supports Vite HMR over Web-sockets, forwarding hot module replacement traffic through secure proxy rules so that live front-end updates work correctly behind TLS.

On the application side, I built a Statamic-driven page builder system where Bard sections map directly to Antlers partials. This allows content editors to construct pages from reusable components while preserving a structured, component-based front-end architecture. I also implemented custom Statamic tags for secure inline SVG rendering and dynamic generation of complex UI elements such as the animated hero section.

The front-end layer combines Unpoly for partial navigation, GSAP and ScrollTrigger for scroll-driven animation, and Locomotive Scroll for smooth scrolling and pinned section behaviour. My custom partial loading system dynamically imports JavaScript modules and scoped CSS per section, with lifecycle hooks that initialise and clean up behaviour on navigation transitions.