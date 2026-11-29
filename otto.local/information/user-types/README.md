# User types

Profiles for **system-user types** in this Otto project: a kind of person who
uses one or more applications in the suite.

Authored with `/otto-user-type` (`define`, `update`, `remove`). Each
profile's slash command always uses the `otto-usertype-` prefix, and the
written name includes the generic type in parentheses:
`/otto-usertype-David (Developer)`, `/otto-usertype-Adam (admin user)`.

One profile file per call name: `<CallName>.md`. The generated command is
`.cursor/commands/otto-usertype-<CallName>.md`. Do not hand-edit it.

Project-local. Never copy these profiles to the otto root.
