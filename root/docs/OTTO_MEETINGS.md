# Otto meetings

`/otto-meeting-notes` records a meeting or a work session for **this** Otto project and, when the recording stops, turns it into a brief and a task list. It does not ask which app is on screen.

Capture is the whole desktop, the system audio mix, and the default microphone. The same recording works for Zoom, Microsoft Teams, Google Meet (browser or desktop), Slack huddles, Discord, Webex, FaceTime, Amazon Chime, Around, GoTo, BlueJeans, a browser screen share, or a local video. There is no per-app plugin, virtual audio device, or menu of platforms. A newly installed app is included because the helper records the displays and whatever the Mac is playing, not a fixed list of bundle ids.

The discussion is about the apps in the repo that contains `otto.config.json`, unless the words on screen or in the transcript name another system.

Building the features is a later step. This flow writes a plan and tasks. It does not write application code, run migrations, or commit.

## Commands

| Command | When |
| --- | --- |
| `/otto-meeting-notes` | No arguments: start capture now. If a capture already stopped itself after idle and the brief is not written, write that brief instead of starting another recording. `stop`: end capture and write the brief and tasks in the same turn. `status`: bytes, cap, sessions. `ingest <video>`: run the same pipeline on a file (the test path). |
| `/otto-meeting-brief` | Optional. Rewrite the brief from an existing session without recording again. |
| `/otto-meeting-tasks` | Optional. Rewrite the task list from an existing brief without recording again. |

The agent runs the CLI from the toolkit root (the parent of `root/engine` in this repo's `.cursor/mcp.json`):

```bash
node <otto-home>/cli/otto.js meeting start
```

```bash
node <otto-home>/cli/otto.js meeting stop
```

```bash
node <otto-home>/cli/otto.js meeting status
```

```bash
node <otto-home>/cli/otto.js meeting ingest /absolute/path/to/video.mp4
```

`otto meeting …` is the same command when the `otto` bin is on `PATH`. Each invocation prints a final `OTTO_MEETING_JSON ` line. Read that line for paths and status.

Flags: `--dir <project>` (default: cwd, walked up to `otto.config.json`), `--profile sparse|full` (default `sparse`), `--id <session>` on stop/status.

## What is recorded

- **Every connected display.** A shared window, a browser tab, slides, or a video player are all just pixels on a display.
- **System audio**, one mix of everything the Mac is playing. If a macOS version will not attach audio to a full-display stream, the helper retries with every running app ScreenCaptureKit reports except itself. That list is discovered at start. It is not configured.
- **The default microphone**, so the local speaker is included when they are on headphones. Meeting apps do not play your own voice back through the speakers.

Default profile is `sparse`:

- Two AAC mono tracks at about 64 kbps (`system.m4a`, `mic.m4a`). About 60 MB/hour.
- JPEG frames, max width 1280, per display, only when that display changes, plus a heartbeat frame every 30 seconds. A static second monitor does not multiply storage.

`--profile full` also writes an H.264 file per display (`full-d<N>.mp4`, about 5 fps, max width 1280). Sparse frames are still saved so the transcript step does not re-watch the movie. Full mode is what the cap is for. A one-hour sparse session is usually well under 200 MB.

While a live capture is running, the helper watches for a meeting surface and for computer activity. A meeting surface is a visible window whose title looks like a call (Zoom Meeting, Google Meet, FaceTime, a Teams window whose title includes a meeting or a call, and the same kind of title). That check does not limit what is recorded.

Default idle stop is 10 minutes. The helper stops itself when all of these are true for that long:

- No meeting surface is on screen.
- No keyboard, pointer, or scroll input.
- The screen content is not changing (a heartbeat frame does not count).
- System audio and the microphone, if they are being captured, stay below a speech level.

A quiet meeting whose window is still up keeps recording. `otto.config.json` `meetings.idleMinutes` overrides the 10 minutes. `0` turns the idle stop off. The helper writes `activity.json` when it stops, including a manual stop. A detached watchdog then transcribes and OCRs the session. The next `/otto-meeting-notes` with no arguments writes the brief instead of starting a new recording, and that brief is limited to the meeting window.

On stop (and at the end of ingest), local tools write:

- `transcript.md` — timestamps, via `whisper.cpp` (`whisper-cli`) when it is installed. System audio is playback (remote people, a shared video). The microphone is the local speaker. The same sentence in both tracks is one moment, not two decisions.
- `visual-cues.md` — on-screen text from the macOS Vision framework, one block per kept frame.

If `whisper-cli` or a ggml model is missing, stop still keeps the audio and says how to install it. OCR still runs. Set `WHISPER_MODEL` to a ggml `.bin` path, or install a model at `~/.cache/whisper/ggml-base.en.bin`.

```bash
brew install whisper-cpp
```

File ingest uses `ffmpeg` (required):

```bash
brew install ffmpeg
```

Live capture uses a small Swift helper built on first start to `<otto-home>/.otto-runtime/otto-capture` (Xcode command-line tools). The live helper writes AAC itself and does not need ffmpeg. macOS may prompt once for Screen Recording and Microphone for that helper. That grant is not a per-app setup. Grant it and run start again if the first launch exits before any media is written. Nothing is uploaded.

## Storage and the cap

Raw media lives in `<repo>/.otto/meetings/` and is gitignored.

```
.otto/meetings/policy.json
.otto/meetings/index.json
.otto/meetings/consent.json
.otto/meetings/<id>/manifest.json
.otto/meetings/<id>/system.m4a
.otto/meetings/<id>/mic.m4a
.otto/meetings/<id>/frames/
.otto/meetings/<id>/activity.json
.otto/meetings/<id>/transcript.md
.otto/meetings/<id>/visual-cues.md
.otto/meetings/<id>/meeting-window.md
.otto/meetings/<id>/brief.md
.otto/meetings/<id>/tasks.md
```

`policy.json` holds `capBytes` (default 8 GiB) and `evict: "oldest-raw-first"`. `otto.config.json` `meetings.capGB` overrides the cap when it is set.

Raw files (audio, frames, full-profile video) count against the cap. Transcripts, visual cues, briefs, and tasks do not, and the cap never deletes them.

Eviction drops the **oldest raw media first**. When a write would pass the cap, `system.m4a`, `mic.m4a`, `frames/`, and any `full-d*.mp4` are removed from the oldest sessions until the total is under the cap. The manifest is marked `rawPurged: true`. A session that is still `recording` is left alone until it stops. `otto meeting status` prints used bytes, the cap, and which sessions have lost their raw media.

The first start in a project writes `consent.json` and prints a one-time note: every display, system audio, and the microphone are recorded locally.

Published copies (no raw media) live in one folder in every Otto project, next to `otto.config.json`. Init and sync create the folder.

```
otto.local/information/meetings/<id>-brief.md
otto.local/information/meetings/<id>-tasks.md
otto.local/information/meetings/PLAN_<id>.md
```

A `file://` link to `otto.local/information/meetings/` opens that folder in the system file explorer. `/otto-save-plan` still writes other plans under `resources/active-build-plans/`. Meeting plans stay in the meetings folder.

## Deduction

After `stop` or `ingest`, or when `meeting start` returns `action: "needs-deduction"`, read `meeting-window.md` first, then `transcript.md` and `visual-cues.md` in full. Run `otto_describe_stack`. Inspect the real files the discussion points at. Then write the three documents below. Do not invent requirements the meeting did not decide. Mark inferences as inferences.

The notes window in `meeting-window.md` is the only span that becomes decisions. Transcript lines are `[hh:mm:ss]` from the start of the recording. Visual-cue headings use the same kind of offset. Ignore speech and on-screen text outside that window. The idle tail after the meeting, and time before the meeting was on screen, are not requirements.

- `meeting-app` — a meeting surface was on screen. Use that span.
- `last-activity` — no meeting window was identified. The capture stopped on idle, and the end is the last keyboard, pointer, screen, or audio activity. Say that in Inferences.
- `full-capture`, or no activity file — a hand stop, or a file ingest. Use the whole session, and still ignore long stretches with no speech and no meeting on screen.

### `brief.md` (session directory and the otto.local copy)

- **Decisions** — what was agreed.
- **Requirements** — testable, each tied to a role slot (`client`, `server`, or `webApps`) and an app folder when the stack has one.
- **Proposed approach** — which existing app and files, what is new versus reused.
- **Out of scope**
- **Open questions**
- **Inferences** — anything the meeting did not actually decide.

Ground names in the stack snapshot on the session manifest and in the live `otto_describe_stack` result. If a role is not yet mapped, say so.

### `tasks.md` (session directory and the otto.local copy)

One task per outcome, ordered by dependency (data, then server, then client or webApp):

- Title
- Role slot
- App folder
- Depends on (task titles, or none)
- Acceptance criteria
- One copy-pasteable `/otto-*` prompt

Each task should be small enough for one agent turn. Mention that `/otto-scope` can estimate the list and `/otto-scope-tracker-start` can time the work. Do not run those unless the user asks. Do not execute the prompts in this turn.

### `otto.local/information/meetings/PLAN_<id>.md`

A standalone plan in the same folder as the brief and the tasks: a short restatement of the brief, then the same task list. This is the file a later session resumes from. `/otto-save-plan` is not required to produce it.

## Test path

`meeting ingest` does not need Screen Recording permission. Any video file stands in for any meeting app: `ffmpeg` pulls mono AAC and change-detected frames, then whisper and Vision OCR run, then deduction is the same as `stop`.

## Limits

- Cursor cannot record the screen by itself. The helper holds the macOS permission.
- System audio needs macOS 13 or newer. File ingest does not.
- Speaker playback can leak into the microphone track. Keep the tracks separate when writing requirements.
- A window on a display that is off, or audio that never plays on this Mac (a phone, another computer), is not in the capture.
- Other people's meetings still need their consent.
- Windows, and a single cap shared by every repo on the machine, are out of v1. Each project has its own cap.
- Idle stop can miss a meeting whose window title does not look like a call. In that case the brief ends at the last computer or audio activity, and the 10 idle minutes are left out.
- A window that still looks like a meeting keeps the recording on, even if the call itself is over, until that window is gone and the computer has been idle for the idle limit.
- A screen that keeps changing on its own (a playing video, a large clock) counts as activity and delays the idle stop.
