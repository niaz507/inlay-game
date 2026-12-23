# Inlay

A small game about seating veneer. Each round cuts a recess in a wooden panel. Loose pieces wait on the tray. You turn them, flip them when the face matters, and drop them into the cut. Then you set the panel.

**Live:** https://niaz507.github.io/inlay-game/

![Inlay on a desktop, the first lozenge beside its tray piece](assets/desktop.png)

![The same round on a phone](assets/mobile.png)

Night, on the same buttercream and cocoa:

![Inlay in the night theme](assets/desktop-dark.png)

## The idea

Marquetry is a fit, not a picture you paint. A piece that is almost in the cut still leaves a gap, and a piece that hangs over the edge is as wrong as a piece that never arrived. Inlay keeps that judgement. When you press Set, each piece is compared with the seat it belongs to. The score is the overlap of the two polygons, divided by the area they cover together. A perfect seat is 125. Eight perfect panels are 1000.

The cut is geometry, not a canvas guess. Pieces are convex, so the overlap is a polygon clip. The same file runs in the page and in Node, so a seat can be tested without a browser.

Eight rounds. The first is one lozenge. The last is eight pieces, five-degree steps, and more than one mirrored face. A word plants the panels. The same word cuts them again. A blank word uses the day’s date. At the end there is a proof: a score, a rank, and a line you can copy. The best total is kept in the browser.

[Designed by Niazur Rahman](https://www.niazur.me)

## How to play

The recess is the darker cut in the panel. Hairline seams show where one piece meets the next. Grain is drawn on the veneer so a reversed face is visible.

| | |
| --- | --- |
| Drag, or a tap | Move a piece. Drop it on the panel to seat it, or back on the tray. |
| Turn left / Turn right, or Q / E | Rotate the held piece by the round’s step. |
| Flip, or F | Reverse the face, from the fourth panel on. |
| Arrows | Nudge the held piece. Shift takes a longer step. |
| 1 to 8 | Hold that piece. |
| Set, or Enter | Judge the panel. The note says how the worst piece missed. |
| Next panel, or Enter | Continue. After the eighth panel, the proof. |
| Panel, then Enter | Start that word from the first cut. |

After you set a panel, the seats are drawn in raspberry so you can see the miss. Setting is final for that round.

A miss is named in words: rotated too far clockwise or anticlockwise, shifted left or right, shifted up or down, the face reversed, too big a gap, or still on the tray.

Light and night follow the system on the first visit. The choice is remembered. The best score is remembered too.

## Scoring

Each piece is matched to a seat. Overlap is the area the placed polygon shares with that seat. Spill is the part of the piece that sits outside the seat. The fit is intersection over union. A fit of 0.985 or better is treated as true, and scores 125. Below that the points fall with the fit. The round is the mean of its pieces, out of 125.

| Fit | Points, out of 125 |
| --- | --- |
| 1.00 | 125 |
| 0.90 | 107 |
| 0.70 | 75 |
| 0.50 | 46 |
| 0.20 | 12 |
| 0 | 0 |

At the end, Copy puts the result on the clipboard, for example `Inlay 848/1000 · Bench hand`.

| Score | Rank |
| --- | --- |
| 920–1000 | Master marqueter |
| 780–919 | Bench hand |
| 600–779 | Veneer setter |
| 400–599 | Shop apprentice |
| Below 400 | Open grain |

## Type and colour

This is not the warm paper and forest green of the calculator, not the cream and madder of Kern, not the zinc and lemon of Swatch, and not the plaster and oxblood of Dowse. An inlay game should look like a bench under a north window: buttercream and cocoa, raspberry for the thing you commit, and brass only as a hairline. The wood of the panel is a separate set of veneer tones, so the page does not pretend to be timber.

The faces are a soft display serif, a text grotesque, and a monospace that was drawn as a grotesque, not as a terminal.

| Role | Face | Why |
| --- | --- | --- |
| Display | [Young Serif](https://fonts.google.com/specimen/Young+Serif) | Bastien Sozeau. A sturdy old-style with a low contrast and a slightly blunt serif. The wordmark, the motif names, and the rank. It is used at its only weight, 400. |
| Text | [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk) | Alfredo Marco Pradil, Hanken Design Co. A text grotesque with real italics. The notes, the hints, and the miss lines. |
| Labels | [Fragment Mono](https://fonts.google.com/specimen/Fragment+Mono) | Wei Huang, URW. A monospace with grotesque proportions. The round index, the seed, the score, and the tray label. |

All three are free under the Open Font License and loaded from Google Fonts. None of them is Inter, Roboto, Poppins, Syne, or Manrope, and none of them was used on the earlier showcase games.

The palette is buttercream, cocoa, raspberry, and brass. Brass is 2.85:1 on the buttercream, short of text contrast, so it is kept to rules and small marks. There is no blue, and no gradient.

| Token | Light | Night | Use |
| --- | --- | --- | --- |
| Buttercream | `#F7E7C1` | `#2B1A12` | Page. Night is deep cocoa. |
| Cocoa | `#3B2416` | `#F7E7C1` | Text, the day rule, piece edges |
| Muted | `#5A3C2C` | `#D4B89A` | Notes, the motif sentence |
| Raspberry | `#A3204A` | `#F07A94` | Set, the held piece, the seat after you lock |
| Raspberry ink | `#F7E7C1` | `#2B1A12` | Type on the Set button |
| Brass | `#A8843A` | `#C4A05A` | Hairline rules and the recess edge only |

Cocoa on buttercream is about 11.8:1. Muted on buttercream is about 8.1:1. Buttercream on raspberry is about 6.0:1, and raspberry on buttercream is the same, so the accent can carry a short label. Night buttercream on cocoa is about 13.6:1. Night muted is about 8.8:1. The lifted raspberry on night cocoa is about 6.3:1, and cocoa on that raspberry is the same. Focus is a 2px ring, 3px outside the control. `prefers-reduced-motion` collapses the short transitions. The panel keeps its wood in forced-colours mode only as far as the system allows; the recess stays outlined so the cut can still be read.

Veneer on the pieces — maple, cherry, walnut, sycamore, padauk, olive, ebony, pear — is mixed from the cocoa and brass, a little warmer or deeper. Those tones are the material, not the interface.

## Run it

`index.html` is at the repository root. Open that file through a local server, or serve the folder. There is no build step, which is what GitHub Pages needs:

```bash
python3 -m http.server
```

Paths are relative, so the same files work under `/inlay-game/`. The live link above works once GitHub Pages is set to deploy from the `main` branch, root directory.

## Tests

```bash
npm test
```

`npm test` runs `node --test`. The same file is `node --test test/inlay.test.js`. It covers polygon area, overlap, a quarter turn, a 15° miss, a reversed face, a perfect seat on every round, the score curve, the ranks, the share line, seeded panels, rising piece counts, finer steps, and round progression.

## License

[MIT](LICENSE). Copyright 2026 Niazur Rahman.
