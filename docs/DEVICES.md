# Supported devices

What Tone Studio does on each pedal. The short list is in the [README](../README.md#devices); this page is the detail behind it. A mark means the feature exists in the app, not that it has been proven on every unit: see the hardware notes in the [Performance guide](PERFORMANCE.md#hardware-results) and the [product plan](PRODUCT-PLAN.md).

| | GP-5 | GP-50 | GP-150 | GP-180 | GP-200 · 200R · 200X | GP-200LT | GP-200JR |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Recognised over USB | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Live editing | ✅ | ✅ | ✅ | ✅ | ✅¹ | ✅¹ | ✅¹ |
| Preset library | ✅ 100 slots | ✅ 100 slots | ✅ 200 slots | ✅ 200 slots | ✅ 256 slots | ✅ 256 slots | ✅ 255 slots |
| Backups | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Restore a backup | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `.prst` export | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `.prst` import | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Pedal settings | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Global EQ | — | — | ✅ | ✅ | ✅² | ✅² | ✅² |
| Footswitches and chain order | ✅ FS1–2 | ✅³ FS1–2 | ✅ FS A–B | ✅ FS A–C | ✅ CTRL 1–8 | ✅ | ✅ |
| Tempo and tap tempo | ✅ | ✅³ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Expression pedal and patch settings | — | ✅³ | ✖️ | ✖️ | ✅ | ✅ | ✅ |
| SnapTones (NAM) over USB | ✅ 30 user slots | ✅ 30 user slots | ✅ 50 user slots | ✅ 50 user slots | ✅ 10 slots | ❔ | ❔ |
| Cab IR inside a SnapTone | ✅ | ✅ | — | — | — | — | — |
| User IRs over USB | ✅ 20 × 512 | ✅ 20 × 512 | ✅ 20 slots | ✅ 20 slots | ✅ 20 × 1024 | ✅ 20 × 1024 | ✅ 20 × 1024 |
| Tone Match | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| [Simulated pedal](#build-it-yourself) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

<sub>✅ works &nbsp;·&nbsp; ✖️ not in Tone Studio &nbsp;·&nbsp; ❔ not known yet whether the pedal has it &nbsp;·&nbsp; — the pedal doesn't have it or doesn't need it</sub>

<br>

¹ **GP-200 knobs come from the built-in [effect list](../README.md#the-gp-200-family)**, or from Valeton's editor if you import its list.<br>
² **The Global EQ write** is known only from Valeton's GP-200 editor, so it's behind *Settings › Experimental pedal commands*.<br>
³ **Some GP-50 commands sit behind Settings › Experimental pedal commands**: live footswitch, order and tempo changes, expression pedal settings, reading a slot without selecting it, and the pedal's own delete, copy and move. With the switch off, footswitches, order and tempo reach the pedal when you save. The simulator always has them.

## GP-5 SnapTone numbers and empty slots

Tone Studio numbers GP-5 and GP-50 SnapTones from 1, as Valeton Suite does: factory captures are SnapTone 1–50 and your own are SnapTone 51–80.

A GP-5 doesn't keep a preset whose NS block uses an empty user SnapTone. It stores SnapTone 1 instead and turns the NS block off. Tone Studio then saves the preset as the pedal stored it, and a notice names the SnapTone the pedal had no capture for. Send a capture to that slot in *Tones*, pick it again in the NS block and save. This was seen on one GP-5 after a firmware reinstall, and not yet on a GP-50.

## GP-200 presets that don't save on Linux

On Linux 6.12 and newer (seen on 6.12, 6.18 and 7.3, now and then on 6.6), a GP-200 can read presets and follow live edits but ignore preset writes, which end with "not verified". Chromium's MIDI code, which the desktop app is built on, hands a long message to Linux's MIDI service (the ALSA sequencer) in pieces, and on these kernels the pieces reach the pedal in several USB packets. The pedal ignores a message that arrives that way. Reads and live edits are short enough to arrive in one piece most of the time. Firefox hands a message over whole, so the browser build works in Firefox; Chrome and Edge have the same problem as the desktop app.

In the desktop app on Linux, *Settings › GP-200: send each message in one piece* sends each message for the GP-200, GP-200LT or GP-200JR to the ALSA sequencer as one event, as Firefox does, so it reaches the pedal in one USB packet. Replies still come the usual way. The switch is off by default and takes effect at the next connection. The session log names the pedal's sequencer port when it is used, or says why it isn't, and then Tone Studio sends the usual way. It is experimental: sending a preset this way was tried by hand on one GP-200 on Linux 6.18 with Tone Studio connected, not yet through this switch. Windows, macOS and the browser build don't have it and don't need it.
