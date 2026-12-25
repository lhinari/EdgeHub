<p align="center">
  <img src="hub/src-tauri/icons/128x128@2x.png" width="128" alt="Edge Hub">
</p>

<h1 align="center">Edge Hub</h1>

<p align="center"><b>23 touch widgets for the Corsair XENEON EDGE, set up from one native Windows app.</b></p>

<p align="center">
  <a href="https://github.com/lhinari/EdgeHub/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/lhinari/EdgeHub?style=flat&logo=github&label=Stars&color=0a7cff"></a>
  <a href="https://github.com/lhinari/EdgeHub/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/lhinari/EdgeHub/total?style=flat&logo=github&label=Downloads&color=44cc11"></a>
  <a href="https://github.com/lhinari/EdgeHub/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/lhinari/EdgeHub?style=flat&label=Release&color=a84dff"></a>
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4?style=flat&logo=windows&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-native-b7410e?style=flat&logo=rust&logoColor=white">
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-2-24c8db?style=flat&logo=tauri&logoColor=white">
  <img alt="iCUE" src="https://img.shields.io/badge/iCUE-5.47%2B-ffd400?style=flat">
</p>

<p align="center">
  <a href="https://github.com/lhinari/EdgeHub/releases/latest"><img alt="Download" src="https://img.shields.io/badge/Download-Edge%20Hub%20for%20Windows-0a7cff?style=for-the-badge&logo=windows&logoColor=white&labelColor=555"></a>
  <a href="https://www.corsair.com/newsroom/press-release/corsair-launches-open-widget-platform-for-the-xeneon-edge-14-5-lcd-touchscreen-on-elgato-marketplace"><img alt="XENEON EDGE" src="https://img.shields.io/badge/Made%20for-XENEON%20EDGE-a84dff?style=for-the-badge&labelColor=555"></a>
</p>

<p align="center"><b>English</b> · <a href="README.fr.md">Français</a></p>

Edge Hub turns the XENEON EDGE 14.5" touchscreen into a control panel for your desk: a Wave Link mixer you drive with your fingers, Discord (channels, messages, voice), your music, your PC sensors, the weather, your calendar, your stream (OBS Studio, Meld Studio, Streamer.bot, VTube Studio), drawing tools and more. Every widget is a regular iCUE widget; theme, colors and options of each one are set in iCUE. The Edge Hub app links them to Wave Link, Discord, Steam and your calendar, keeps your lists, and sets the shapes they all share (corners, spacing, glass), with a live preview of your screen.

Everything runs on your PC: no account, no cloud. The app is a small native Rust (Tauri 2) program that sits next to the clock and talks to the widgets on `127.0.0.1` only. English and French.

## Screenshots

<table>
  <tr><td align="center"><img src="docs/screenshots/app.png" alt="The Edge Hub app: live preview of the screen and its settings"><br><sub>The Edge Hub app: live preview of the screen and its settings</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/dashboard.png" alt="Dashboard: Wave Link mixer, music, clock, PC sensors"><br><sub>Dashboard: Wave Link mixer, music, clock, PC sensors</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/voice.png" alt="Discord: servers, channels, live messages and voice"><br><sub>Discord: servers, channels, live messages and voice</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/live.png" alt="Streaming: Meld scenes, Twitch chat, events, Streamer.bot actions"><br><sub>Streaming: Meld scenes, Twitch chat, events, Streamer.bot actions</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/studio.png" alt="Art studio: reference images, palettes, session stopwatch"><br><sub>Art studio: reference images, palettes, session stopwatch</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/day.png" alt="Your day: calendar, clock, weather, to-do list"><br><sub>Your day: calendar, clock, weather, to-do list</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/games.png" alt="Games: your Steam library, launched with two taps"><br><sub>Games: your Steam library, launched with two taps</sub></td></tr>
</table>

## The widgets

| | Widgets |
|---|---|
| **Sound** | Wave Link mixer (one fader and one mute per channel, any mix) · Wave Link compact (big mic mute, mix faders) · Music (whatever Windows is playing: Apple Music, Spotify…) |
| **Discord** | Servers, channels, live messages, favorites, notifications, and voice: who is talking, join, leave, mute, mic and headset, volume 0–200 % per person |
| **Stream** | Scenes (OBS Studio or Meld Studio: scenes, go live, REC, clip, screenshot) · Chat (Twitch via Streamer.bot) · Events (follows, subs, bits, raids, with session counters) · Actions (a Streamer.bot action group as buttons) · Avatar (VTube Studio expressions and hotkeys) · Next stream (countdown from your schedule) |
| **PC** | My PC (iCUE sensors as rings or bars) · Graphs (sensor history) · Games (Steam library) |
| **Day** | Clock (three time zones) · Weather (Open-Meteo, no key) · Calendar (iCal links) · List (to-dos you tick by touch) · Timer (Pomodoro) |
| **Art** | Reference (your reference images, slideshow, swipe) · Palette (your palettes, big swatches) · Commissions (client, step, deadline) · Stopwatch (session and daily total) |
| **Games** | Warframe (open world cycles, fissures, Baro Ki'Teer, sortie) |

Each widget has a guide in the app (**Guides** page): what it does, how to use it, how to make it yours.

## Installation

1. Download `EdgeHubSetup.exe` from the [Releases](https://github.com/lhinari/EdgeHub/releases/latest) and run it. The app is not code-signed, so Windows SmartScreen shows a blue warning: click **More info**, then **Run anyway**.
2. Download the `edge-*.icuewidget` files you want from the same release and import them in iCUE (iCUE 5.47 or later, 5.54 for Music), then place them on your XENEON EDGE.
3. Open Edge Hub (icon next to the clock) to connect Wave Link and Discord, write your lists (tasks, schedule, palettes, commissions) and choose the shape shared by all cards. Theme, background, color, text size and the options of each widget are set in iCUE.

Wave Link, Discord, Steam and the calendar go through Edge Hub, so keep it running (it starts with Windows). Discord needs a one-time setup: Discord only lets you control your own client through an app you create on the Discord Developer Portal. The **Connections** page walks you through it in five steps.

Edge Hub then keeps itself up to date: it checks GitHub for new releases and installs them from **About**, where you can also pick the stable or beta channel and turn on automatic installation. Widgets are updated by importing the new files in iCUE.

## Try the widgets without an EDGE

The repository has a simulator: a 2560 × 720 screen like the EDGE, ready-made layouts, the iCUE settings panel of each widget, demo data or your real apps, French or English.

```
npm install
npm run build
npm run preview        # then open http://127.0.0.1:5500
```

## Build

You need Node.js 20+, Python 3 (for the simulator) and Rust with the Tauri 2 prerequisites.

```
npm install
npm run validate       # checks every widget with the iCUE widget CLI
npm run package        # builds dist/edge-*.icuewidget
cd hub/src-tauri
npx tauri build        # builds the Windows installer
```

Each widget lives in `widgets/<category>/edge-<name>/`. Shared code lives in `shared/lib/` and is copied into each widget by `npm run build`: edit `shared/`, never the copies. To add a widget, create its folder in the right category: the scripts and the installer pick it up on their own. Widget icons come from `scripts/icons.mjs` (`npm run icons`).

## Project structure

```
widgets/
├── audio/          Wave Link mixer, Wave Link compact, Music
├── creative/       Reference, Palette, Commissions, Stopwatch
├── gaming/         Games (Steam), Warframe
├── productivity/   Clock, Weather, Calendar, List, Timer
├── social/         Discord
├── streaming/      Scenes, Chat, Events, Actions, Avatar, Next stream
└── system/         My PC, Graphs
hub/                Edge Hub (Rust + Tauri 2) and its settings window
shared/lib/         code shared by every widget
scripts/            build, packaging, icons, simulator server
index.html          the simulator
```


## Privacy

Edge Hub only listens on `127.0.0.1:18950` and refuses requests from websites. Settings are stored in `%APPDATA%\EdgeHub\config.json`; your Discord app secret and tokens stay in a separate file there and are never sent to the widgets. Apart from GitHub, the only online services are the ones you turn on: Open-Meteo (weather), warframestat.us (Warframe), your calendar links, Discord and the Steam image cache. To look for updates, it only asks GitHub for the list of releases of this project; the downloaded installer is checked against the SHA-256 published by GitHub.

## Not affiliated

Edge Hub is an independent project. XENEON EDGE and iCUE are trademarks of Corsair; Wave Link and Elgato of Corsair/Elgato; Discord, Steam, Twitch, OBS Studio, Meld Studio, Streamer.bot and VTube Studio belong to their owners.
