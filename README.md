# Dayform — Make room for a good day.

**A little structure. A little momentum. Tasks, habits, and reflections in one installable, offline-ready app.**

![React 19](https://img.shields.io/badge/React_19-121212?logo=react&logoColor=61DAFB)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript_5.9-121212?logo=typescript&logoColor=3178C6)
![Vite 7](https://img.shields.io/badge/Vite_7-121212?logo=vite&logoColor=FF5500)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS_4-121212?logo=tailwindcss&logoColor=38BDF8)
![Installable PWA](https://img.shields.io/badge/Installable_PWA-B8FF00?logo=pwa&logoColor=121212)

Some days need a plan. Some days need somewhere to put the noise. Dayform gives you both: a daily command center, a calendar for what's ahead, an inbox for loose thoughts, and a visual record of the small things you kept showing up for.

## Table of contents

- [About the project](#about-the-project)
- [A look inside](#a-look-inside)
- [Key features](#key-features)
- [Tech stack & architecture](#tech-stack--architecture)
- [Getting started](#getting-started)
- [Usage guide](#usage-guide)
- [Install, offline & updates](#install-offline--updates)
- [Your data & backups](#your-data--backups)
- [Project structure](#project-structure)
- [Checks & production build](#checks--production-build)
- [Deploy to Vercel](#deploy-to-vercel)
- [Future roadmap](#future-roadmap)
- [Contributing](#contributing)

## About the project

A long task list can tell you what's unfinished without helping you decide what matters. Dayform puts the next useful action up front, shows how much time you've actually planned, and gives unfinished work somewhere to go.

Build a reading habit, resist another late-night scroll, schedule an exam, or capture a thought before it disappears. At the end of the day, leave a short reflection. Over time, those ordinary days become a journey you can revisit.

Dayform runs in your browser and stores your saved data on your device. There's no account setup or backend to configure.

## A look inside

> **Screenshot placeholder — Neo-Brutalist Paper**  
> Add a mobile Today view here: warm paper, crisp ink, orange accents, and hard offset shadows.

> **Screenshot placeholder — Cyber-Terminal**  
> Add a Journey or Calendar view here: matte charcoal, fine borders, and acid-lime readouts.

> **Demo GIF placeholder**  
> Show Quick Add → task completion → Calendar → Journey in a short recording.

## Key features

- **Today, with breathing room.** Quick task entry, three priority levels, time estimates, a customizable daily capacity, stale-task badges, optional completion rewards, and swipe or tap actions.
- **Capture from anywhere.** A floating **+** opens a focused task sheet on every tab. Add an optional deadline; future tasks land on Calendar. **Up Next** brings the closest upcoming deadline or event forward, then falls back to task priority.
- **Habits that tell a story.** Build and Break habits have health bars, current and best streaks, daily check-ins, and slip-trigger logging. Task completions can build a live combo chain.
- **A gentler setting.** Ghost Mode protects habit health and streaks while focusing the task list on high-priority essentials.
- **Plans worth looking forward to.** Month/week calendars, event/task filters, future tasks, important events, optional reminders, and sealed time capsules that become Journey memories when opened.
- **A place for loose ends.** Brain Dump captures thoughts with Enter. Triage them into Today, schedule them, turn them into habits, or bury them in a recoverable Task Graveyard.
- **Progress you can explore.** Animated concentric rings, a seven-day momentum wave, priority balance, slip-trigger insights, flashbacks, and a winding milestone trail. Tap a day for its reflection and saved details.
- **A small closing ritual.** The End-of-Day Campfire helps you move unfinished tasks, record your mood, and save a one-sentence reflection.
- **Two distinct atmospheres.** Switch between **Neo-Brutalist Paper** and **Cyber-Terminal**. Your preference persists, with responsive layouts, keyboard controls, reduced-motion support, and haptic feedback where available.
- **Built to travel.** Installable Android PWA, bundled fonts, offline app assets, automatic updates, a manual update check, and JSON backup export/import. The manifest has one native app shortcut: **Add Task**.

## Tech stack & architecture

| Layer | What it does |
| --- | --- |
| React 19 + TypeScript | Typed components, forms, and shared application state |
| Vite 7 | Development server and production asset builds |
| Tailwind CSS 4 + custom CSS | Utility tooling, shared theme tokens, and two visual styles |
| Framer Motion | Page transitions, tactile feedback, and animated progress graphics |
| Lucide | Consistent interface icons |
| React Context + localStorage | Local persistence for tasks, habits, events, logs, and preferences |
| Custom SVG | Streak rings, momentum wave, and milestone trail |
| vite-plugin-pwa + Workbox | Manifest generation, precaching, offline navigation, and updates |
| Vercel | Static hosting with SPA rewrites and service-worker cache headers |

`AppContext` owns the data model and actions. The four pages consume that context; helpers in `src/lib` derive Journey metrics, urgent items, notifications, and update behavior. Shared components handle capture, dialogs, reminders, and app updates.

There is no server-side database or authentication layer. The production bundle is a static `dist` directory.

## Getting started

### Prerequisites

- **Node.js 22.12 or newer**, with npm.
- Git to clone the repository.
- A modern browser. Production PWA features require HTTPS; localhost also works for testing.

### Clone, install, run

Replace `YOUR_USERNAME` with the GitHub owner of your published repository:

```sh
git clone https://github.com/YOUR_USERNAME/dayform-planner.git
cd dayform-planner
npm install
npm run dev
```

Open the local URL printed by Vite. No environment variables are required.

To preview the production app, including its service worker:

```sh
npm run build
npm run preview
```

Run commands from the directory containing `package.json`. The development server does not register the production service worker.

## Usage guide

### 1. Make today manageable

Create a task in Today or tap the global **+**. Pick a priority, add a deadline if needed, and save with Enter. Quick Add uses a 30-minute estimate; Today's task entry also lets you choose 15, 30, 60, or 120 minutes and attach a reward.

The time-budget bar shows planned minutes against your daily capacity. Complete a task with its checkmark or a right swipe; use the move control or a left swipe to defer it. The header's Up Next checkmark completes the task or important event it displays.

### 2. Keep a ritual going

Add a Build habit for something you want more of, or a Break habit for a loop you want to interrupt. Complete or resist once per local day. If you slip, choose a trigger; Journey uses those logs to surface patterns. Switch Ghost Mode on when you need a smaller day.

### 3. Give later a place

In Calendar, select a date to see its agenda. **Add a plan** creates a future task or important event. Pull a future task into Today whenever you're ready. Seal a time capsule with a message and future unlock date; open it when it becomes available to save the memory in Journey.

### 4. Empty your head

Type a thought into Dump and press Enter. **Do Today**, **Schedule**, **Make Habit**, or **Bury** gives it a next step. Buried tasks remain in the collapsible graveyard until you resurrect them or confirm permanent removal.

### 5. Notice what changed

Journey's wave points show exact daily counts. Switch Today/7 days for task metrics, filter the trail to milestones, or tap a stop to revisit a day. Close the day through Today's **End-of-Day Campfire** to save your mood and reflection.

## Install, offline & updates

On Android Chrome, visit the HTTPS app and choose **Install app** or **Add to home screen** from the browser menu when available. Settings also offers an install button when the browser supplies an install prompt. The standalone app uses portrait orientation and custom regular/maskable icons.

After the first successful load, the service worker caches the app shell and bundled fonts. Saved productivity data remains in localStorage. The **Add Task** home-screen app shortcut opens the capture sheet directly through `/?action=quick-add`.

New builds automatically activate after their assets finish caching. Update checks run on launch, when the app returns to the foreground or reconnects, and every minute while visible. Journey's **Check for Update** button checks and reloads manually. A refreshed build briefly shows “App updated to latest version”. Saved localStorage is preserved; unsaved form text can be interrupted by a refresh.

Reminders are checked while Dayform is open and when you return. Browser notification permission is optional; in-app alerts still work without it. This is local scheduling, so reminders are not closed-app alarms or a push notification service.

## Your data & backups

- Saved app state lives under `dayform-state-v1` in localStorage. New installs start empty, with zero progress, the Paper theme, Ghost Mode off, and a six-hour daily capacity. Older installs receive a one-time cleanup of the original demo items and their fake progress; personal records are preserved.
- Use **Export Backup (.json)** in Journey or Settings to keep a copy. Import validates the file and asks before replacing current data.
- Keep deploying to the same production domain: a different origin has separate browser storage. Clearing site data or uninstalling with data removal can erase local records.
- Capsule messages are hidden by the interface until their unlock date; they are plain text in local storage and exported JSON, not encrypted secrets.
- `widget_up_next` mirrors the displayed urgent item as `{ title, priority, deadlineText }` for a future widget integration. It is not an implemented native Android widget.

## Project structure

```text
dayform-planner/
|-- public/
|   |-- favicon.svg
|   `-- icons/                  # App, maskable, and Add Task shortcut icons
|-- scripts/
|   |-- generate-icons.mjs
|   |-- verify-state.mjs
|   |-- verify-journey.mjs
|   |-- verify-quick-add.mjs
|   `-- verify-updates.mjs
|-- src/
|   |-- components/            # Dialogs, reminders, Quick Add, Up Next, updates
|   |-- context/
|   |   `-- AppContext.tsx      # Typed state, actions, persistence, backups
|   |-- lib/                   # Derived metrics and browser integrations
|   |-- pages/
|   |   |-- TodayTab.tsx
|   |   |-- CalendarTab.tsx
|   |   |-- DumpTab.tsx
|   |   `-- JourneyTab.tsx
|   |-- App.tsx
|   |-- main.tsx
|   |-- styles.css             # Foundations and shared theme tokens
|   |-- planner.css
|   |-- journey.css
|   `-- quick-add.css
|-- .gitignore
|-- index.html
|-- package.json
|-- package-lock.json
|-- tsconfig.json
|-- vercel.json
|-- vite.config.ts             # PWA manifest and Workbox configuration
`-- README.md
```

The build generates `dist/manifest.webmanifest` and the service worker; those generated files stay out of source control.

## Checks & production build

```sh
npm run build
npm run test:state
npm run test:journey
npm run test:quick-add
npm run test:updates
```

Build before running `test:updates`, which inspects the generated worker. The checks cover backup compatibility, habit maintenance, scheduling, reminders, Journey calculations, capsule privacy, Quick Add routing, urgency selection, and update activation. Their temporary output goes into the ignored `qa-artifacts` folder.

To regenerate the PNG icons without extra image tooling:

```sh
node scripts/generate-icons.mjs
```

## Deploy to Vercel

Import the published repository into Vercel. Use the **Vite** preset, `npm run build`, and `dist` as the output directory. Set the root to the folder containing `package.json`; when importing a larger workspace, that folder is `dayform`.

The included `vercel.json` supplies SPA rewrites and a no-cache header for `sw.js`. No backend, API keys, or environment variables are needed. Future deployments to the same production origin can update the installed app while retaining its saved local data.

## Future roadmap

These are ideas for future work, not features available today:

- [ ] A native Android widget that reads the Up Next handoff.
- [ ] Optional cross-device sync with clear ownership and export controls.
- [ ] Recurring tasks and more flexible repeat schedules.
- [ ] Search and filtering for larger task collections and longer journeys.
- [ ] More browser/device coverage and automated accessibility checks.

## Contributing

Small, focused improvements are welcome. Open an issue to describe a bug or discuss a larger idea, then fork the repository and create a branch for your change.

Keep both themes usable, preserve keyboard and touch access, and avoid breaking existing saved state or JSON backups. Include a short description of the behavior you changed and how you checked it. For interface changes, add before/after screenshots in both themes.

Run the relevant checks above and the production build before opening a pull request. Use conventional commit messages such as `fix: correct a reminder time` or `feat: add a calendar filter`.

---

**Built for real life. Including the messy bits.**
