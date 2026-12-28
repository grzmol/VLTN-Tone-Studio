# UI refresh plan

Status: done. Goal: a more modern Tone Studio where the gear is the main thing on screen, and a renderer that
starts faster. The left rail, the three Rig groups, the keyboard shortcuts and every existing function stay.

## Goals

- Amps, cabs and pedals look like real objects: material, light, shadow, depth.
- Rig: larger gear, a choice of three backgrounds, a magnifier on hover, click to enlarge, a "Zoom out" button.
- "Change SnapTone" and "Change cab or IR" buttons on the gear and in the enlarged view.
- Library, Setlist, Tones, Device, Song and Settings use the same gear pictures.
- The main script is split, so a screen loads when it is opened.

## Non-goals

- No change to protocols, drivers, write paths, backups or file formats.
- No new functions in Song (MIDI cues, lyrics and band only get the new surfaces).

## Measured today (2026-12-28)

| What | Value |
|---|---|
| Main renderer script | 4,333 KB, one file; screens are not lazy |
| Largest parts of it | song code about 1.3 MB, protocol code of all pedal families about 670 KB, react-dom 638 KB |
| `three` 0.187.0, only the parts used | 562 KB minified, 145 KB gzip |
| Tests | 4,449 Vitest passed, 7 skipped; 177 toolkit passed; typecheck clean |

## Approaches for the gear pictures

1. **Render in the app, cache on disk (chosen).** three.js draws a model once, off screen, to a transparent WebP. Works for
   every catalog name, also the GP-200 catalog that only exists after the user's installation is read.
2. Pre-rendered files in the repository. No runtime dependency, but it cannot cover catalogs created at runtime.
3. Live 3D on screen. Knobs and light move for real, but it uses the GPU all the time and is hard to keep accessible.

## Design

- **Style source.** `ampStyle` and `pedal-styles.ts` already give each model its colours and layout. The 3D builder reads
  those; there is no second table of looks.
- **Picture.** `components/gear/render3d/` builds the model and returns the picture plus the position of each knob. It is a
  dynamic import, so `three` stays out of the main script.
- **Cache.** Key: hash of name, style, knob list and renderer version. IndexedDB, with a size limit; the oldest entries go first.
- **Controls.** Knob pointers, LEDs, faders and switches are drawn over the picture from live values. `GearFrame`, `KnobHit`
  and the accessible labels stay, so keyboard, wheel, drag and typed values keep working.
- **Fallback.** The current SVG drawing shows until the picture is ready, and stays if WebGL is missing or the render fails.
- **Zoom.** `rig-store` gets `isZoomed`; the enlarged block is the selected one. The existing board zoom bar goes away; its stored value is ignored.
- **Magnifier.** It hides over a knob, so a click on a knob never enlarges the pedal. `prefers-reduced-motion` skips the move.
- **Background.** A new app setting `rigBackground` (`studio`, `room`, `stage`), validated like the other settings.
- **Library covers.** A slot shows its gear only after it was read. Unread slots say "Not read yet"; covers never start a read.

## Stages

Each stage is usable alone, passes all checks and gets its own pull request.

1. **Faster start and brand.** Lazy screens, `manualChunks` only where a measurement supports it, new icon in the title bar.
2. **Gear pictures.** Builder, cache, control overlay, fallback, tests.
3. **Rig.** Backgrounds, magnifier, zoom, SnapTone and IR buttons, picker.
4. **Library, Setlist, stage mode.**
5. **Tones, capture editor, Device, Settings.**
6. **Song.** Mixer, tone match, performance.

## Checks

- Every stage: `npm run typecheck`, `npm test`, `npm run test:toolkit`, `electron-vite build`, and the screens on
  `?mock=gp5`, `gp200` and `gp150` with an empty console.
- Stage 1 target: main script at least 40% smaller than 4,333 KB. If it is not reached, the result is reported as it is.
- Stage 2, measured on an Apple Silicon Mac: 86-112 ms per pedal, 173 ms per cab and 269 ms per amp, in a worker. A saved picture
  takes 51-278 KB. The 400 saved pictures stay under about 110 MB.
- Result (2026-12-29): the script read at launch is 2,349 KB (427 KB gzip), 53% smaller than the 5,009 KB measured the same way
  before stage 1. `three` is not part of it. Tests: 4,469 Vitest passed, 7 skipped; 177 toolkit passed.
- A saved song does not store a pedal preset, so its tile shows its colour and not gear.

## Risks

- Computers without WebGL keep the SVG drawings.
- The first visit to a picker needs many pictures. They render one at a time, visible ones first.
- Uncommitted work touches `ModelPicker.tsx`, `RigHeader.tsx`, `SlotPanel.tsx` and `library/actions.tsx`, which stages 3 to 5
  also change. It should be committed before stage 1.
