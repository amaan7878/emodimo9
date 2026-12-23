# emodimo9 🎮

A fast, lightweight, dark-mode arcade mini-games website built with vanilla HTML, CSS, and JavaScript, featuring **6 instant-play games** and **9 dedicated Adsterra ad unit slots**.

## Included Games
- 🚀 **Emoji Dash** — Dodge bombs & catch falling stars
- 🐍 **Neon Snake** — Classic arcade snake with keyboard & touch controls
- 🃏 **Memory Flip** — Emoji pair-matching puzzle
- ⚡ **Reaction Blitz** — Millisecond reflex tester
- 🔢 **2048 Mini** — Classic 4×4 tile-merging puzzle
- 🔨 **Whack-a-Mood** — 30-second arcade clicker

## Adsterra Ad Slots (9/9)
All 9 Adsterra ad unit slots are pre-positioned in `index.html` with clearly labeled comments:

| # | Ad Unit Format | Location in `index.html` | Element ID / Placement |
|---|----------------|--------------------------|------------------------|
| 1 | **Popunder** | `<head>` | Comment block `ADSTERRA SLOT 1/9: POPUNDER` |
| 2 | **Banner 728×90** | Top desktop leaderboard | `#adsterra-728x90` |
| 3 | **Banner 320×50** | Top mobile banner | `#adsterra-320x50` |
| 4 | **Banner 160×600** | Left sticky skyscraper | `#adsterra-160x600` |
| 5 | **Banner 468×60** | Mid-page banner below game stage | `#adsterra-468x60` |
| 6 | **Native Banner** | Sponsored section below mid-banner | `#adsterra-native` |
| 7 | **Banner 300×250** | Right sidebar medium rectangle | `#adsterra-300x250` |
| 8 | **Banner 160×300** | Right sidebar half-skyscraper | `#adsterra-160x300` |
| 9 | **Social Bar** | Before `</body>` | Comment block `ADSTERRA SLOT 9/9: SOCIAL BAR` |

To activate ads, paste your Adsterra `<script>` tags into each corresponding slot in `index.html` and remove the `.ad-placeholder-text` span if desired.
