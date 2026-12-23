# Video Analysis — Silk Saree Ecommerce Showcase

Source: `WhatsApp Video 2026-12-08 at 1.46.27 PM.mp4` (480×854, 30 fps, 45.9 s).
The clip is a phone recording of a laptop scrolling through a single-page luxury
silk-saree store (brand in the video: a demo brand by @genz.webdeveloper). Our build
recreates the same structure, sections and motion under the **GeetVastra** brand.

## Global design language

| Element | Observed |
|---|---|
| Background | Off-white `#F7F5F2`, very airy; sections are full-viewport |
| Primary | Deep maroon `#5A1220` (navbar, marquee), crimson/rani pink `#C2185B` (CTAs, footer) |
| Accent | Turmeric gold `#F2C230` (active nav pill), saffron→rose gradient on keyword of every heading |
| Headings | Bold geometric sans, dark slate `#1F2937`; last word gradient (e.g. "Try the **Look.**", "Pick a **Silk**") |
| Logo | Serif, gold, small crown/temple mark above the wordmark |
| Navbar | Floating rounded **pill**, maroon, centered, 7 links, active link = yellow pill, cart button = pink pill with count bubble on the right |
| Ticker | Fixed maroon marquee at the bottom: "KANJIVARAM ✦ PURE ZARI ✦ HANDWOVEN ✦ TEMPLE BORDER ✦ …" scrolling forever |
| Buttons | Fully rounded pink pills with a white circle "→" knob on the right |

## Timeline (frame by frame)

| Time | Section | What happens / animation |
|---|---|---|
| 0.0–1.0 s | **Intro curtain** | Full screen red silk with gold paisley/zari motif. Fabric ripples (vertical folds wave), then the curtain lifts upward with a wavy bottom edge. |
| 1.0–2.0 s | Curtain → hero | Curtain's bottom edge is a sine wave while it rises, revealing the showroom. Navbar drops in. |
| 2.0–3.5 s | **Hero** | Full-bleed showroom imagery with slow Ken-Burns zoom/pan. Caption bottom-right: "Woven by hand, thread by thread." Marquee ticker starts. |
| 3.5–4.0 s | Thumbnail strip | Row of small look thumbnails, cascading in. |
| 4.0–6.5 s | **Try the Look.** | "Eight looks, styled head to toe. Tap a look to see the pieces." Row of full-length models that slide horizontally (drag/scroll). |
| 6.5–9.5 s | Look detail | Clicking a model: others fade/slide away, chosen model centers; numbered **hotspot dots** pop on saree/blouse/jewellery; right panel lists pieces with thumbnails + prices and a pink "Add the look" button. Look name top-left ("Ivory Elephant"). |
| 9.5–11.5 s | **Pick a Silk** | Fan of bright tilted cards (green, red, blue, orange, purple, crimson) with huge condensed uppercase names ("KOORAI CHECK", "MURSHIDABAD MAROON", "MONSOON", "SINDOOR", "MAGENTA SHOT SILK"), a model, price and a round "+" button. Cards sit on an arc and rotate as you scroll horizontally. |
| 12.0–15.0 s | **Every silk, on the rail.** | A clothes rail with hangers. Carousel: centered saree is sharp & enlarged with its hanger hook, neighbours blurred; ← → arrows; name, colour chips, size dots, "Add to bag". Heading slides under the sticky nav. |
| 15.0–19.5 s | Rail filters | Filter chips: All pieces · Silk Sarees · Half Sarees · Full-sleeve Blouses · Half-sleeve Blouses · Dresses (counts in bubbles). Switching a chip slides garments in/out along the rail; hangers swing. |
| 20.0 s | **Ten silks. Ten muses.** | Horizontal row of product cards (model photo, name, short line, price, "Add" pill). Running script line "Every thread an offering. Woven by hand. Worn in devotion." + "View all" toggle. |
| 20.5–25.5 s | **Feel the drape** | Centered video of a model in a red saree; left & right columns of photos scroll in opposite directions (parallax). Pink "Purchase the Collection" CTA. |
| 26.0 s | Bridal preview | (see 33 s) |
| 27.0 s | **Silk, in motion.** | Row of vertical reel cards in perspective, each with title + price. |
| 28.0–32.5 s | Reel viewer | Clicking a reel opens an **Instagram-story style** viewer: dark blurred backdrop, centre 9:16 card with progress bar, avatar, close ×, title ("Marina Morning", "Kaali Banarasi", "Ponni Kanjivaram", "Pachai Pattu"), description, price, "Add to bag"; previous/next reels peek on the sides, auto-advances. |
| 33.0 s | **The Bridal Collection** | Arch-shaped (temple door) cards on a curved arc; centre card is larger & sharp, sides are rotated, smaller, faded. Name under centre ("Manjal Kalyanam Pattu", "Sindoor Pattu Vow"), "Add to cart". Auto-rotates. |
| 34.0–41.0 s | **Three silks, one weave.** | Bundle builder. "Any three silks, 10% off". Thin flowing lines across the screen; "Choose a silk to weave it in" + round swatches. Each pick turns a line into a flowing textured **silk ribbon**; after three picks the ribbons **braid into a helix** ("Woven as one"), bundle price with strike-through, toast "Woven and in your bag. You saved ₹X", sticky "Add to cart". |
| 41.0 s | **Footer** | Crimson block: "Woven with heritage. Draped for **today**." + big italic serif logo, columns Shop / Explore / Support / Legal, newsletter input. |
| 42–46 s | Outro | Video overlay only (not part of the site). |

## Implementation map

| Section | Component | Technique |
|---|---|---|
| Curtain intro | `IntroCurtain` | Canvas wave-distorted silk + GSAP lift with SVG wave clip |
| Navbar / ticker | `Navbar`, `Marquee` | Framer Motion layoutId active pill, CSS marquee |
| Hero | `Hero` | Ken-Burns, staggered text reveal |
| Try the Look | `TryTheLook` | Framer Motion `layout` + AnimatePresence, hotspots |
| Pick a Silk | `PickASilk` | Scroll-linked arc rotation (`useScroll`/drag) |
| The Rack | `TheRack` | Carousel w/ blur depth, filter chips, swinging hangers |
| Ten Muses | `TenMuses` | Horizontal drag row + marquee script |
| Feel the drape | `FeelTheDrape` | Opposing infinite columns |
| Silk in motion | `SilkInMotion` | Perspective reel row + story modal with progress |
| Bridal | `Bridal` | Arc carousel, arch mask |
| Three silks | `ThreeSilks` | Canvas ribbons → braid helix, bundle cart logic |
| Cart | `CartDrawer` + `CartProvider` | Context + localStorage |

Imagery: the video uses real model photos/videos. The build ships with generated
SVG saree artwork so it works out of the box; drop real photos into
`public/images/` and set `image` on products in `lib/products.ts` to replace them.
