# Frame Preview — Status

The app is in this folder, with the design notes. It was not given a separate folder.

## Built

- Load a photo in the browser, correct its orientation, and keep a working copy at 3000 px on the long edge.
- Straighten by dragging four corners, with a magnifier. Done flattens the quad. Skip uses the photo as it is.
- Real size in centimetres, with A4, A3, 30×40, 40×50, 50×70, and Swap.
- Typed size stretches the photo into the centimetres. Photo shape keeps the photo’s proportions. She can switch each time. A note appears when the two disagree by more than about 3%.
- Mount, deeper bottom, double mount with a reveal, and a bevel.
- Eighteen drawn frames, eight modern and ten classic, each with an era line. Mitred corners, light from the top left.
- Wall colour, centred piece, soft shadow.
- Outside size in centimetres, always visible in the controls.
- Pin A and compare side by side with the live look.
- Up to eight named looks in local storage. Settings only.
- JPEG at 1600 px, 3000 px, or the painting’s own resolution. iPad uses the share sheet. Mac downloads the file.
- Installable: manifest, icons, and a service worker. Online loads the latest files. Offline uses the stored copy.
- Last-used settings are remembered.

## Checked on this Mac

Opened at http://127.0.0.1:8820 in a landscape window and a portrait window.

- A photo loads and the straighten step appears, with a handle on each corner.
- Dragging the corners and tapping Done produces a flat rectangle. The four corner colours land on the four corners of the result.
- A 40×50 cm painting with an 8 cm mount and a 3 cm frame measures 62×72 cm outside. The picture on screen matches that proportion.
- All 18 frames draw, and the preview updates as soon as a control changes.
- Pin, compare, and a named look all work. Compare shows A on the left and the live look on the right.
- Save as JPEG downloads a `.jpg` on the Mac. The share sheet still has to be tried on the iPad.
- The service worker registers. Add to Home Screen, and working with Wi-Fi off, still have to be tried on the iPad.
- The mount and double-mount rows are 44 pt tall. Buttons and swatches meet that size.

## Not done yet

- A public web address. GitHub Pages is the intended host. See the README.
- A check on the iPad itself: Photos, the share sheet, Add to Home Screen, and Wi-Fi off.

## How to try it

```bash
python3 -m http.server 8820 --bind 127.0.0.1
```

Open http://127.0.0.1:8820

Port 8820 is recorded in `~/.cursor/skills/localhost-ports/ports.md`.
