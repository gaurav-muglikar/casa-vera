# Casa Vera — a residence you can walk through

An architectural showcase concept: instead of scrolling past sections, you **walk through the house**. Each room is a real CSS 3D box (floor, ceiling, walls, and a doorway cut into the back wall) stacked along the Z-axis. Scrolling pushes the camera forward through each doorway into the next room; scrolling up walks you back out.

**Six rooms:** Foyer → Living → Kitchen & Dining → Study → Bedroom → Terrace.

## Features

- True 3D walkthrough — perspective camera, doorway pass-throughs, rooms visible *through* doorways two rooms ahead
- Atmospheric haze that clears as you approach each room
- Engraved room-name lintels above every doorway
- Blueprint floor-plan mini-map with a live position dot (clickable)
- Room captions, progress rail, mouse look-around, arrow-key navigation
- Hand-drawn inline SVG furniture, film grain, vignette
- No frameworks, no build step — three files

## Run it

Open `index.html` in a browser. That's it.

## Tech notes

The interesting math lives in `main.js`: with CSS `perspective: P`, the eye sits `P` px in front of the screen plane, so all room/wall culling is done in *eye space* — back walls hide only at the exact distance where their doorframe has slid off the viewport, and furniture dissolves as it sweeps past the camera.

---

Concept demo. "Atelier Meridian" and "Casa Vera" are fictional.
