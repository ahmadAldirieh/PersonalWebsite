# ahmadaldirieh.com

Personal portfolio website for Ahmad Aldirieh — Electrical Engineering student at the University of Waterloo.

## Tech Stack

Pure vanilla HTML, CSS, and JavaScript. No frameworks, no build tools, no dependencies.

- **HTML5** — semantic markup, inline SVG, multi-page structure
- **CSS3** — custom properties, grid, flexbox, SVG animation, dark only
- **JavaScript (ES6+)** — DOM manipulation, SVG viewBox camera, IntersectionObserver, event delegation

Hosted on **Vercel**, auto-deploys on push to main.

## Structure

```
/
├── index.html                  # Main page — the live schematic
├── sheet.css                   # Schematic styles (black / green only)
├── sheet.js                    # Circuit state, current flow, camera
├── styles.css                  # Shared theme + project-page styles
├── script.js                   # Scroll reveal, gallery, nav
├── favicon.svg                 # AA favicon
├── resume.pdf                  # Resume
├── project-firefighter.html    # Inferno-1400 project page
├── project-hrvita.html         # HRVita project page
├── project-frenzyflyer.html    # Frenzy Flyer project page
├── project-sumo.html           # Sumo robot project page
├── project-linefollower.html   # Line follower project page
└── media/                      # Compressed images and videos
```

## The circuit

The front page is a working schematic, not a picture of one. A 24 V
source feeds a bus through main breaker `SW1`; four parallel branches
hang between the bus and the return rail, each with its own switch:

| Branch | Parts | Section | Current at 24 V |
|---|---|---|---|
| 1 | `R1 ∥ R2`, 10k each | About | 4.8 mA |
| 2 | `L1` 10 mH, `R4` 2k0, `C1` shunt | Experience | 12 mA |
| 3 | `SW4` centre-off SPDT → `U1` op-amp or `U2` XOR | Projects | 8 mA |
| 4 | `R3` 330R, `D1` LED | Contact | 66.7 mA |

Closing a switch energizes that branch and starts current flowing
through it; the title block totals the load. Conductors distinguish
**hot** (voltage present) from **carrying current** — with the bus live
and every branch open, the rails glow but nothing flows, which is what
actually happens. `C1` is a shunt rather than a series part, because a
series capacitor would block DC entirely. `SW4` selects one of two
project branches and has a centre-off position.

## Features

- A portfolio laid out and wired as an engineering drawing
- Switch-driven navigation: close a breaker to read a section
- Animated current flow on live conductors only
- Camera pans and zooms between branches like a CAD viewport
- Schematic-textured background, black and green throughout
- Per-project gallery with photo and video switching
- Stacks the sheet above the text under 900px
- Honours `prefers-reduced-motion`
- No JavaScript frameworks or CSS preprocessors
