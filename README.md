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
| 2 | `R4` 2k0, `R6` 2k0, `C1` 470 µF across `R6` | Experience | steady 6 mA; `C1` charges to 12 V with τ = 0.47 s |
| 3 | `R5` pot, `U1`, `Rf`/`Rg` | Projects | non-inverting amp, ×3, clips at the rail |
| 4 | `R3` 330R, `D1` LED | Contact | 66.7 mA, LED lights |

The bus is energized by soldering the joint at `V1`: drag a wire across
the gap between the two terminals and the joint takes, with sparks.

Every value on the sheet is used. Branch currents come from the drawn
components, the title block totals them, and the speed of the current
dots in a conductor is set by the current in it — so the two parallel
legs visibly carry half of what the trunk does.

Conductors distinguish **hot** (voltage present) from **carrying
current**: with the bus live and all branches open the rails glow but
nothing flows. Resistor zigzags are part of the conductor, so current
travels through the bends rather than past a symbol.

Details worth keeping right if the circuit is edited:

- `C1` sits across `R6`, not in series with the branch. In series it
  would block DC and the branch would stop conducting once charged.
- `U1`'s supply rails are omitted from the drawing, as they usually are
  on a signal sheet; its current still comes from the branch.
- The op-amp output saturates below the rail. Push the pot past 7.3 V
  in and the readout clips instead of reporting an impossible voltage.
- Electrons run from negative to positive, so the dash animation runs
  against the direction each path is authored in.

## Reading it

Each section opens a full sheet over the drawing — about, experience,
projects with photographs, contact. Scroll to the end of a sheet and
one more nudge moves to the next section, closing that branch's switch
on the way. Sheets minimize to a title bar, and the instrument rail on
the right carries every voltage and current so the sheets stay prose.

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
