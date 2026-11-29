# meetings

Published output of `/otto-meeting-notes`, `/otto-meeting-brief`, and `/otto-meeting-tasks`.

Every Otto project uses this same path, next to `otto.config.json`:

`otto.local/information/meetings/`

| File | Written by |
| --- | --- |
| `<id>-brief.md` | `/otto-meeting-notes` (on stop) and `/otto-meeting-brief` |
| `<id>-tasks.md` | `/otto-meeting-notes` (on stop) and `/otto-meeting-tasks` |
| `PLAN_<id>.md` | `/otto-meeting-notes` (on stop) and `/otto-meeting-tasks` |

Raw capture (audio, frames, and the session workspace) stays in `.otto/meetings/<id>/` and is gitignored. This folder is the copy to open in the file explorer.

A `file://` link to this directory opens it in the system file explorer.
