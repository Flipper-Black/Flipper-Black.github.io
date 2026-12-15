# Philipp Wirth · Flipper-Black

[Visit the portfolio](https://flipper-black.github.io/)

A buildless GitHub Pages portfolio with five projects in computer vision, automation, robotics, experimental physics, and games, plus the founding story of Barcona Systems.

- The hero uses the default Atmosphere and Horizon demo from React Bits’ Gradient ASCII, with its published static preview as the fallback. It runs as a fixed backdrop behind the whole page and dims on scroll so text stays readable. The Motion button remembers the visitor’s preference and the site honors reduced motion.
- The on-demand menu branches into the five projects. Project details are native disclosures and work without JavaScript.
- The Barcona Systems project plays the Barqona film (`assets/barqona-film.mp4`, H.264, loaded only on play). The other project clips are short silent loops that start when a project opens, unless motion is paused or reduced.
- Neon Drift is a separate, buildless Endless edition with the fully upgraded Sovereign fixed as the ship. Pick one of four difficulties and steer with the mouse, arrow keys, or the touch pad.
- The contact composer opens a prefilled GitHub issue or email draft for the visitor to review and submit. Direct contact links also work without JavaScript.

## Local development

```sh
python3 -m http.server 4174 --bind 127.0.0.1
```

Open [the local site](http://127.0.0.1:4174/). Edit `index.html`, `styles.css`, and `interactions.js` for the page and its interactions. GitHub Pages serves the root of `main`. The legacy `/portfolio/` URL redirects to the root and preserves fragments and queries.

## Credits

[React Bits](https://reactbits.dev/backgrounds/gradient-ascii) by David Haz supplies the Gradient ASCII shader, demo defaults, and static preview. Other UI interactions draw on the React Bits catalog. The shader and self-hosted fonts have license notices in `assets/`.
