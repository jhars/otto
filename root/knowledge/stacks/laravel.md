<!-- GENERATED from catalog.json by generate.js — do not edit by hand. -->

# Laravel

- **id:** `laravel`
- **Role:** server
- **Category:** web-framework
- **Versions seen:** 12.x
- **Recognition markers:** `artisan`, `composer.json`, `config/app.php`, `bootstrap/app.php`, `routes/web.php`, `laravel/framework (composer dependency)`

Full-stack PHP MVC monolith: one deployable serves server-side logic (PHP), the client (server-rendered Blade views), and the database (Eloquent ORM) from a single origin. Ships routing, migrations, queues, and the artisan CLI.

## Packages & tools

| Package | Version | What it's for |
| --- | --- | --- |
| `php` | ^8.2 | Language runtime the framework and application code execute on. |
| `laravel/framework` | ^12.0 | The Laravel framework core: routing, Eloquent ORM, Blade templating, migrations, queues, and the artisan CLI. |
| `laravel/tinker` | ^2.10 | REPL for interacting with the application and Eloquent models from the command line. |
| `phpunit/phpunit` | ^11.5 | PHP testing framework used for unit and feature tests (php artisan test). |
| `laravel-vite-plugin` | ^2.0 | Vite plugin that compiles and hot-reloads the app's CSS/JS assets for Blade. |
| `vite` | ^7.0 | Front-end build tool/dev server used for Laravel's asset pipeline (not a SPA framework). |

## Notes

- Monolith architecture: server logic, the server-rendered client (Blade), and database access (Eloquent) all live in one project and are served from a single origin/server address (no separate API base, no CORS). In otto's role-slot model this single app conceptually spans server + webApps + database.
- Detection nuance: a Laravel app ships a vite.config.js and package.json for its asset pipeline, which can cause a false 'react-vite' match unless a Laravel signature (artisan/composer.json/config/app.php) is present and scores higher.
- Learned locally while cataloging otto knowledge; universal Laravel framework knowledge only (no app-specific business logic).

---

_first cataloged 2026-09-04 · last updated 2026-09-04_

