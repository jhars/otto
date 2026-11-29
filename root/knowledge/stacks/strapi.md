<!-- GENERATED from catalog.json by generate.js — do not edit by hand. -->

# Strapi v5

- **id:** `strapi`
- **Role:** server
- **Category:** backend-cms
- **Versions seen:** 5.16.0
- **Recognition markers:** `@strapi/* package`, `@strapi/strapi (dependency)`, `.strapi-updater.json`, `src/admin/app.example.js`, `src/admin/app.example.tsx`, `src/admin/vite.config.example.js`

Open-source Node.js headless CMS that generates a REST and GraphQL API plus an admin panel from content-type models. Uses its own Knex-based data layer (not Sequelize).

## Packages & tools

| Package | Version | What it's for |
| --- | --- | --- |
| `@strapi/strapi` | 5.16.0 | Core headless-CMS runtime, content-type engine, and admin panel. |
| `@strapi/plugin-users-permissions` | 5.16.0 | Authentication with roles and per-endpoint permissions. |
| `@strapi/plugin-cloud` | 5.16.0 | Integration for deploying to Strapi Cloud. |
| `@strapi/provider-upload-aws-s3` | ^5.19.0 | Media-library upload provider that stores files in AWS S3. |
| `better-sqlite3` | 11.3.0 | Embedded SQLite driver used as the local development database. |
| `mysql2` | ^3.14.1 | MySQL client driver used for the production database. |
| `@sendgrid/mail` | ^8.1.5 | Sends transactional email through SendGrid. |

## Notes

- Database is pluggable: SQLite (better-sqlite3) for dev, MySQL (mysql2) for prod.
- Ships a React-based admin panel, which is why react/react-dom appear in server dependencies.
- The Strapi platform is explicit: a readable package.json with any @strapi/* dependency. config/database.js or src/api alone is not Strapi. Strapi-only files count only when package.json cannot be read.
- Strapi calls a table a collection (collection type). /otto-strapi-collection is that reference. It is generated into server/otto.local.server/commands/ when a server app depends on @strapi/*.
- Strapi calls one record in a collection an entry. /otto-strapi-entry is that reference, installed the same way.

---

_first cataloged 2026-08-24 · last updated 2026-11-22_

