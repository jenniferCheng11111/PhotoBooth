# Jen's PhotoBooth ★ 2025

**▶ Try it: https://jennifercheng11111.github.io/PhotoBooth/**

A little photobooth that runs in the browser. Pick a theme, pick 4, 3, 2 or 1 photos, smile through the 3-2-1 countdowns (the screen flashes after each photo), then download your strip.

## The files

| File         | What it does                                                    |
| ------------ | --------------------------------------------------------------- |
| `index.html` | the five screens: home → theme → frame → booth → result          |
| `style.css`  | how the pages look (stripes, cut-out letters, paper buttons)    |
| `app.js`     | moving between screens, the camera, countdown, flash, download  |
| `themes.js`  | the 8 frame themes, drawn in code                               |

No build step, no `npm install`, no `node_modules`.

## Run it on your computer

Pick one:

- **VS Code:** install the **Live Server** extension, right-click `index.html` → *Open with Live Server*.
- **Terminal:** `python3 -m http.server` in this folder, then open http://localhost:8000.

Allow camera access when the browser asks. (Browsers only allow the camera on `localhost` or `https://`.)

## Put it online with GitHub Pages

1. Push to GitHub.
2. On GitHub, open **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.

After a minute it's live at `https://jennifercheng11111.github.io/PhotoBooth/`. Every push updates it.

## Add a theme

In `themes.js`, copy a theme object (for example `lace_`), give it a new `id` and `name`, change the drawing, and add it to the `THEMES` list at the bottom. It shows up on the theme screen by itself, in all four sizes.
