# Hasan Chisthiyya Academy — Sanad 2027 Common DP Maker

Ultra-lightweight, mobile-first **Common DP Maker** for the public campaign of **Hasan Chisthiyya Academy's 4th Anniversary & Sanad Conferment (Silver Jubilee Celebration)**, organized by **Ajmeer Khaja Gareeb Nawaz Charitable Trust (A.G.N.C.T)**.

## Features
- **Zero Backend & 100% Private:** All photo cropping and compositing runs locally inside the user's browser via HTML5 `<canvas>`. No photos leave the device.
- **Classic Emerald & Gold Palette:** Deep Emerald Green (`#064E3B`), Muted Gold (`#D4AF37`), and Cream (`#FAF9F6`).
- **Image-Only Quick Flow:** Upload photo → drag / pinch / zoom / rotate → download crisp `1080×1080px` PNG Common DP.
- **WhatsApp Campaign Invite:** One-tap button to share the DP maker link with friends and groups.
- **Cross-Device Ready:** Smooth on Android Chrome, iOS Safari, Firefox, and WhatsApp/Instagram in-app browsers with press-and-hold fallback modal.

## Run Locally
```bash
npm run dev
```
Open `http://localhost:3001` (runs on port `3001` so it won't conflict with the Sanad frame app on port `3000`).

## Replacing the Placeholder `assets/frame.png`
1. Save your final Common DP PNG (transparent cutout) to `assets/frame.png`.
2. Update `FRAME_CONFIG` at the top of `app.js` with your frame's `canvasWidth`, `canvasHeight`, `bgColor`, and `cutout` shape/coordinates (`'circle'`, `'roundedRect'`, or `'rect'`).
3. If your new frame has a different aspect ratio, update `aspect-ratio` on `.frame-mockup` and `#editorCanvas` in `style.css` (and `.mockup-photo-slot` positioning).

## Deploy to Vercel
Push this folder to GitHub or run `npx vercel` inside this directory with **Framework Preset: Other** and no build step.
