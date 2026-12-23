# Go Home Music Box

Go Home Music Box is a lightweight, zero-dependency web app that pairs escalating Web Audio API music-box melodies with a pulsing Galactic Blue ambient glow so you never lose track of time when it is time to head home.

## Key Features

- **Web Audio API Melodies:** Synthesizes sound directly in the browser with no external audio files—choose between **Soft Lullaby**, **Twilight Chime**, and **Gentle Box**, each with subtle echo and a smooth 26-second escalating volume ramp visualized by a 5-bar volume meter.
- **Galactic Blue Ambient Glow:** Features a frosted slate-blue card, a circular SVG countdown ring, and a toggleable **Cosmic Blue Glow** ambient halo that breathes and pulses in sync with each note when the alarm rings.
- **Commute Buffer:** Enter your commute time (0–180 minutes) to automatically subtract travel time from your countdown so the reminder triggers early enough for you to leave on schedule.
- **Snooze 5 Min:** Silences the active melody and starts a fresh 5-minute countdown reminder with one click.
- **Reset Timer:** Immediately stops playback and glow effects, clears status banners, and restores the default timer (`00:10`) and commute buffer (`0 min`).
- **Quick Session Controls:** Includes **Start / Pause / Resume Timer**, **Test Melody Now** for instant previews, and **I'm Packing Up** to stop the alarm with a friendly *"Safe travels home!"* farewell banner.

## How to Open & Test Locally

No build tools or package installations are required.

1. **Open the app:** Double-click `index.html` (or drag it into any modern desktop or mobile browser such as Chrome, Edge, Firefox, or Safari).
   - *Optional:* You can also serve the folder over HTTP using `python -m http.server` or `npx serve .` and visit the local URL shown in your terminal.
2. **Preview audio and glow immediately:** Click **Test Melody Now** to hear the selected melody, watch the volume meter ramp up, and see the Galactic Blue ambient glow pulse with each note.
3. **Test the countdown:** Leave the default `0m 10s` duration (or enter a custom time and optional **Commute Buffer**) and click **Start Timer** to watch the circular ring count down to `00:00`.
4. **Try the controls:** Switch melodies while ringing, toggle **Cosmic Blue Glow**, click **Snooze 5 Min** for a 5-minute extension, click **I'm Packing Up** to finish, or click **Reset Timer** to return to defaults.

## Troubleshooting Audio Permissions

Modern browsers suspend the Web Audio API (`AudioContext`) until the page receives a direct user gesture (a click or tap). If you do not hear sound when the melody plays:

- Click **Start Timer** or **Test Melody Now** directly on the page so the browser unlocks audio playback.
- Verify that the browser tab is not muted, your site sound permissions are set to **Allow**, and your system volume is turned up.

## Inventor

Ishwar A Iyer
