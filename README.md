# Frame Preview

A private preview for trying a painting in different mounts, frames and wall colours. It runs in the browser. The photo never leaves the iPad or the Mac.

The design notes are in this same folder: `Frame Preview — v1 Design and Cursor Prompt.md`.

## Run it on this Mac

From this folder:

```bash
python3 -m http.server 8820 --bind 127.0.0.1
```

Then open [http://127.0.0.1:8820](http://127.0.0.1:8820).

Do not open `index.html` from the Finder. The scripts need the local server.

This Mac keeps its localhost ports in `~/.cursor/skills/localhost-ports/ports.md`. Frame Preview uses **8820**. Port 8000 is already taken.

## How to use it

1. Choose a photo. On an iPad that can be Photos, Files or the camera.
2. Drag the four corners onto the painting, then tap **Done**. **Skip** uses the photo as it is. A magnifier appears while a corner is dragged.
3. Enter the painting’s real width and height in centimetres, or tap a preset. **Swap** turns a portrait size landscape.
4. **Typed size** stretches the photo into those centimetres. **Photo shape** keeps the photo’s proportions and links the two numbers. You can switch whenever you want. If the photo and the typed size disagree by more than about 3%, the panel says so.
5. Turn the mount on or off, pick a colour, and set its width. **Deeper bottom** adds mount on the bottom edge only. **Double mount** shows a thin second colour around the painting.
6. Choose a frame. The line under the list is the era. Width and finish change at once. The figure at the top of the controls is the outside size, painting plus mount plus frame.
7. Pick a wall colour. The framed piece sits on that wall with a soft shadow.
8. **Pin as A**, change something, then **Compare A and B**. Left is the pinned look. Right is the one you are changing.
9. **Save look** keeps up to eight named setups on this device. It does not keep the photo.
10. **Save as JPEG** offers 1600 px, 3000 px, or the full painting. On an iPad, the share sheet opens so you can tap Save Image. On a Mac, the file downloads. The name looks like `frame-preview-20261206-1430.jpg`. If a comparison is open, the JPEG includes both.

Changing a control updates the preview immediately.

## Put it on the iPad

The iPad has to load the app from a web address. A free static host is enough. GitHub Pages only sends the app’s files. It never receives the photos.

1. Create a GitHub repository and push this folder.
2. In the repository, open Settings → Pages, and deploy from the main branch, root folder.
3. On the iPad, open the Pages address in Safari.
4. Tap Share, then Add to Home Screen.

The first open needs a connection, so the iPad can store the app. After that it opens full screen from the home screen and works with Wi-Fi off. Open it once while online after any update, so the stored copy refreshes.

The design note and this README can stay in the folder. They are not part of the preview.

## What it will not do

There is no account, no upload, and no server of your own. Frames are drawn by the app, so there are no frame photographs to license. It is laid out for an iPad and a Mac, not a phone.
