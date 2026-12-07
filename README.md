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

The front page is a working schematic, not a picture of one. Connecting
`V1` energizes a 24 V bus. Four branches hang off it, each with its own
switch and its own ground:

| Branch | Parts | Section | Behaviour |
|---|---|---|---|
| 1 | `R1 ∥ R2`, 10k each | About | 4.8 mA total, splitting 2.4 mA per leg |
| 2 | `R4` 2k0, `C1` 470 µF | Experience | charges with τ = 0.94 s; current decays to zero |
| 3 | `R5` pot, `U1`, `Rf`/`Rg` | Projects | non-inverting amp, ×3, clips at the rail |
| 4 | `R3` 330R, `D1` LED | Contact | 66.7 mA, LED lights |

Every value on the sheet is used. Branch currents come from the drawn
components, the title block totals them, and the speed of the current
dots in a conductor is set by the current in it — so the two parallel
legs visibly carry half of what the trunk does.

Conductors distinguish **hot** (voltage present) from **carrying
current**: with the bus live and all branches open the rails glow but
nothing flows. Resistor zigzags are part of the conductor, so current
travels through the bends rather than past a symbol.

Three details worth keeping right if the circuit is edited:

- `C1` is in series to ground, so branch 2 conducts only while charging.
  That is what a capacitor does on DC, and the meters show it.
- `U1` is drawn with its supply pins fed from the branch, not floating.
- The op-amp output saturates below the rail. Push the pot past 7.3 V
  in and the readout clips instead of reporting an impossible voltage.

## Features

- A portfolio laid out and wired as an engineering drawing
- Switch-driven navigation: close a branch to read a section
- Components that actually behave: RC charging, current division,
  amplifier gain and clipping, forward current through the LED
- Current flow animated only where current really flows, at a speed
  set by the magnitude
- Drag to pan, scroll to zoom, like a 2D schematic editor
- Dark only, on a dot grid
- Per-project gallery with photo and video switching
- Stacks the sheet above the text under 900px
- Honours `prefers-reduced-motion`
- No JavaScript frameworks or CSS preprocessors
