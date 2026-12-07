# ahmadaldirieh.com

Personal portfolio website for Ahmad Aldirieh — Electrical Engineering student at the University of Waterloo.

## Tech Stack

Pure vanilla HTML, CSS, and JavaScript. No frameworks, no build tools, no dependencies.

- **HTML5** — semantic markup, multi-page structure
- **CSS3** — custom properties, grid, flexbox, animations, dark/light theming
- **JavaScript (ES6+)** — DOM manipulation, IntersectionObserver, localStorage, canvas API, event delegation

Hosted on **Vercel**, auto-deploys on push to main.

## Structure

```
/
├── index.html                  # Main page — the schematic sheet
├── lab.css                     # Schematic styles
├── lab.js                      # Path scrub, camera, RC filter
├── plain.html                  # Plain version, linked from the nav
├── styles.css                  # Shared theme + plain-page styles
├── script.js                   # Theme toggle, scroll reveal, gallery, nav
├── favicon.svg                 # AA favicon
├── resume.pdf                  # Resume
├── project-firefighter.html    # Inferno-1400 project page
├── project-hrvita.html         # HRVita project page
├── project-frenzyflyer.html    # Frenzy Flyer project page
├── project-sumo.html           # Sumo robot project page
├── project-linefollower.html   # Line follower project page
└── media/                      # Compressed images and videos
```

The main page draws the site as a schematic sheet. Scrolling advances a
pulse along a routed signal path; the camera follows it and each
component energizes as the signal arrives. Project pages are reached by
cross-reference, and they navigate back to `plain.html`.

## Features

- Portfolio laid out as an engineering drawing, with a title block
- Scroll-driven signal trace with a camera that follows the pulse
- Live first-order RC low-pass, solved and plotted in the browser
- Plain version always one click away, for fast or assistive reading
- Dark / light mode toggle (persisted via localStorage)
- Scroll reveal animations via IntersectionObserver
- Per-project gallery with photo and video switching
- Falls back to a static sheet with stacked content under 820px
- Honours `prefers-reduced-motion`
- No JavaScript frameworks or CSS preprocessors
