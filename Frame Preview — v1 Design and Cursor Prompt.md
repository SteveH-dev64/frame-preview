# Frame Preview — v1 Design and Cursor Prompt

## Design summary (v1)
- **Who:** an artist checking how a painting looks in different mounts, frames and wall colours.
- **Devices:** iPad (Safari) first, MacBook second. Not designed for phones.
- **Where it runs:** entirely in the browser. Photos never leave the device. No accounts, no server, no AI.
- **Project folder:** `/Users/stevehipkin/Frame_Preview`
- **Tech:** plain HTML, CSS and JavaScript using an HTML Canvas, with no build step. Installable to the iPad home screen as a web app that works offline.
- **Getting it onto the iPad:** the iPad must load it from a web address. The simplest option is free static hosting (GitHub Pages or Netlify). Photos still stay on the iPad, because the hosted site only delivers the app's code.

### Workflow
1. Load photo: choose from Photos, Files or the camera.
2. Straighten: drag four corner handles onto the painting's corners, then press "Done". Perspective correction flattens it.
3. Real size: enter width × height in cm. Presets: A4, A3, 30×40, 40×50, 50×70.
4. Mount: on or off, colour (swatches plus picker), width in cm, optional extra-deep bottom, optional double mount with an inner colour and reveal, and a bevel-edge shadow.
5. Frame: a style library, plus width and colour/finish where the style allows.
6. Wall: swatches (gallery white, warm white, greige, sage, navy, charcoal, terracotta) plus a colour picker. The framed piece is shown centred with a soft drop shadow.
7. Compare: pin the current look as A, try another, and view A and B side by side.
8. Save: export a JPEG at a choice of 1600, 3000 or full resolution. On iPad this uses the Share sheet, so she can tap "Save Image" to put it in Photos. On Mac it downloads the file.

### Frame library (drawn by code, not photos, so nothing to license)
**Modern:** thin black metal · white wood · natural oak · walnut · brushed gold metal · floating box (tray) frame · canvas float with gap · frameless (mount only).
**Classic, from art history:**
- Italian Renaissance cassetta (flat with a raised outer and inner edge)
- Florentine gilt
- Dutch Golden Age black ebonised ripple
- Baroque carved gilt
- French Louis XV / Rococo
- Victorian gilt with a swept profile
- Whistler reeded (Impressionist era)
- Arts & Crafts oak
- Art Deco stepped
- Shaker / Modernist plain hardwood

Each style shows a one-line note on its era in a small info tooltip.

## Acceptance checks
1. On the iPad, a photo loads from Photos and appears within 2 seconds.
2. A painting photographed at an angle comes out rectangular after the corners are adjusted.
3. Changing any option updates the preview instantly, with no Apply button.
4. A 40×50 cm painting with an 8 cm mount and a 3 cm frame looks correctly proportioned.
5. Every frame style draws with clean mitred corners and no gaps.
6. "Save as JPEG" puts an image in iPad Photos via the Share sheet, and downloads a .jpg on the Mac.
7. A/B compare shows two different looks side by side.
8. Added to the iPad home screen, it opens full screen and works with Wi-Fi off.
9. Buttons and controls are comfortable to use with a finger, at least 44 pt.

---

## Paste-ready Cursor prompt
(Open the folder `/Users/stevehipkin/Frame_Preview` in Cursor, then paste this into the Agent chat.)

```
You are building "Frame Preview", a small personal web app for an artist (my wife) to preview a photo of her painting in different mounts, frames and wall colours, and save the result as a JPEG.

CONSTRAINTS
- Plain HTML, CSS, vanilla JavaScript (ES modules). No frameworks, no build step, no npm required to run.
- Everything runs client-side using <canvas>. No server code, no uploads, no analytics, no external CDNs at runtime.
- Primary target: iPad Safari (landscape and portrait, touch). Secondary: Safari/Chrome on MacBook. Not optimised for phones.
- Make it an installable PWA: manifest.json, icons, and a service worker that caches all assets so it works offline once loaded.
- Touch targets at least 44pt. Clean, calm, gallery-like UI: preview takes most of the screen, controls in a collapsible side panel (bottom sheet in portrait).

FILE STRUCTURE (create)
- index.html, styles.css, manifest.json, sw.js
- js/app.js (state + UI wiring)
- js/perspective.js (4-corner homography warp to a flat rectangle)
- js/render.js (draws wall, shadow, frame, mount(s), artwork onto canvas)
- js/frames.js (frame style library, each style drawn procedurally)
- js/export.js (JPEG export; iPad uses navigator.share with a File, fallback to download link)
- icons/ (simple generated placeholder icons 192 and 512)
- README.md (how to run locally: `python3 -m http.server 8000`; how to deploy to GitHub Pages)
- "*** Frame Preview — Status.md" (what's built, what's next)
- .cursor/rules/frame-preview.mdc (alwaysApply: summarise these constraints)

WORKFLOW
1. Load photo: <input type="file" accept="image/*">. Handle large iPad photos by downscaling a working copy to max 3000px long edge; keep orientation correct (respect EXIF).
2. Straighten: show image with 4 draggable corner handles (touch + mouse), magnifier loupe while dragging. "Done" warps the quad into a flat rectangle using a homography (implement in perspective.js; render via triangle-subdivided drawImage or pixel resample; must look clean). "Skip" uses the image as-is.
3. Real size: width × height in cm inputs plus presets (A4, A3, 30x40, 40x50, 50x70). Default aspect from the straightened image. All mount/frame widths are in cm and scaled from this.
4. Mount: toggle; colour swatches (bright white, off-white, ivory, grey, black, navy) + colour picker; width cm (0–15, default 6); optional extra bottom weighting (cm); optional double mount (inner colour, reveal 0.3–1.5cm); subtle bevel highlight/shadow around the window.
5. Frame: choose from library (see below); width cm (1–10); colour/finish choice where the style allows; draw with mitred corners, light from top-left, profile shading via gradients.
6. Wall: swatches (gallery white #F4F2EE, warm white, greige, sage, navy, charcoal, terracotta) + colour picker. Framed piece centred with a soft realistic drop shadow. Wall fills the canvas.
7. Compare: "Pin as A" stores the current settings; toggle side-by-side A | current.
8. Save: "Save as JPEG" with size options 1600px, 3000px, full. Render at chosen size offscreen, export quality 0.92. On iPad call navigator.share({files:[file]}) so she can tap Save Image; otherwise trigger download. Filename: frame-preview-YYYYMMDD-HHMM.jpg.
- Remember last-used settings and up to 8 named "favourite looks" in localStorage (settings only, not images).

FRAME LIBRARY (js/frames.js) — each entry: id, name, group ("Modern" or "Classic"), era note (one line), default width cm, finishes[], draw(ctx, rect, widthPx, finish)
Modern: thin black metal; white wood; natural oak (subtle grain); walnut; brushed gold metal; floating box/tray frame (with gap); canvas float with shadow gap; frameless (mount only).
Classic: Italian Renaissance cassetta; Florentine gilt; Dutch Golden Age black ebonised ripple; Baroque carved gilt (procedural ornament pattern along the moulding); French Louis XV/Rococo; Victorian swept gilt; Whistler reeded; Arts & Crafts oak; Art Deco stepped; Shaker/Modernist plain hardwood.
Show the era note in an info tooltip. Gilt styles use gold gradients with darker recesses and highlights to read as carved/gilded.

ACCEPTANCE CHECKS (verify and report each)
1. Photo loads on iPad Safari within ~2s and preview appears.
2. A painting photographed at an angle becomes a clean rectangle after corner adjust.
3. Every control updates the preview instantly (no Apply button), smoothly on iPad.
4. A 40x50cm piece with 8cm mount and 3cm frame is proportionally correct.
5. All frame styles render with clean mitred corners, no gaps or seams.
6. Save as JPEG: iPad shows Share sheet with Save Image; Mac downloads a .jpg.
7. A/B compare works.
8. Installed to iPad home screen, opens full screen and works offline.

Work in small steps: first get load → straighten → mount → one frame → wall → save working end to end, then add the full frame library, then compare/favourites, then PWA. After each step, update the Status file and tell me how to test it.
