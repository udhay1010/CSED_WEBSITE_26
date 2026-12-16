# Continuous sky background

`SiteBackground` paints one fixed, noninteractive Canvas 2D layer at z-index 0.
Earth and the main title remain above it, content sits above Earth, and navigation
stays fixed. Events' former opaque section background is transparent; Board has an
explicit foreground stacking level. Layout, section content, card interaction,
Earth framing, and the opening animation are retained.

Home and upper About are pure black. Actual section bounds drive smooth palette
changes through lower About's charcoal/red, Events' red cloud banks, and Board's muted
red-black/grey. The reference palette moves from black through deep wine-red into
cool silver-grey smoke at the bottom. Broad translucent haze wisps give the lower
sky soft variation without adding landscape imagery. There are no separate
section background panels or image assets.

Three layers of overlapping, softly fading cloud banks form the red fog.
Their irregular shapes drift and billow slowly, leaving dark gaps for stars.
The atmospheric pattern and distant stars travel at 4% of normal scroll speed.
The haze fades across the whole viewport from lower About into Events, lingering
through early Board before settling down. There is no section-sized mask moving
with the foreground and no vertical aurora strands.
Home/About retain their existing stars; additional background stars begin around
Events, remain clearest in dark gaps, and become quieter through Board.

The cloud buffer renders below full resolution and ambient animation is capped
at 24fps. Animation stops outside the red fog region and while the page is hidden.
Reduced motion holds the clouds and stars still and disables parallax. Resizing,
font/layout changes, deep links, and reverse scrolling use measured section bounds.

Verify with `node tests/site-background-browser.mjs`. Screenshots and results are
written to `.local-artifacts/site-background/` for desktop, tablet, and mobile.
