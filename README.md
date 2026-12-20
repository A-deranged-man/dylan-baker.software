
<img src="logo.png" alt="Dylan Baker Software Logo" width="200"/>

# dylan-baker.software

## What this repo does

The Statamic CMS (Laravel) application and content behind https://dylan-baker.software.

It does not run on its own. The Docker platform, [`dbs-laravel-platform`](https://github.com/A-deranged-man/dbs-laravel-platform), clones this repository into its `./dylan-baker.software` directory and runs it in Nginx, PHP-FPM and Node.js containers behind the `dbs-reverse-proxy` stack. This is a separate Git repository inside the platform checkout (not a submodule); the platform ignores it.

```
dbs-laravel-platform/            platform repository (Docker, setup, deploy keys)
└── dylan-baker.software/        this repository
    ├── .github/workflows/deploy.yml
    ├── deploy.sh                server-side deployment of this repository
    ├── config/statamic/git.php  Statamic git integration
    ├── .env.example
    └── …                        Statamic/Laravel application and content
```

## Getting started

Set up through the platform, not from here:

1. Clone `dbs-laravel-platform` and follow its README: put the two deploy keys in a private directory of your choosing outside both checkouts, set their paths in the platform `.env` (`GITHUB_PLATFORM_KEY_PATH`, `GITHUB_SITE_KEY_PATH`; `setup.sh` asks for them), and run `./setup.sh --dev` (or `--prod` on the server).
2. Setup clones this repository with the site deploy key (or reuses an existing checkout), creates `.env` from `.env.example` (in production with `APP_ENV=production` and `APP_DEBUG=false`), installs Composer and npm dependencies and generates `APP_KEY` if it is empty.
3. Review `.env`: `APP_URL`, `VITE_HMR_HOST`, mail settings and the Statamic licence.

Run commands through the platform's containers, from the platform directory:

```bash
docker compose exec php php artisan …     # Artisan
docker compose exec php php please …      # Please
docker compose exec php composer …        # Composer
docker compose exec node npm run dev      # Vite dev server (https://test.dylan-baker.software)
docker compose exec node npm run build    # production assets
```

Do not run `artisan`, `please`, `composer` or `git` in this directory as root or with `sudo`: the PHP container runs as the platform's `HOST_UID`, and root-owned files break deployments.

## Environment

`.env.example` lists the settings this site uses, with development defaults and production notes. `.env` is never committed. Notable settings:

| Variable | Development | Production |
|---|---|---|
| `APP_ENV` / `APP_DEBUG` | `local` / `true` | `production` / `false` |
| `APP_URL` | `https://test.dylan-baker.software` | `https://dylan-baker.software` |
| `VITE_HMR_HOST` | `test.dylan-baker.software` | not used |
| `QUEUE_CONNECTION` | `sync` | `sync` (the platform has no queue worker) |
| `STATAMIC_PRO_ENABLED` | as licensed | `true` (git automation is a Pro feature) |
| `STATAMIC_GIT_ENABLED` / `STATAMIC_GIT_PUSH` | `false` / `false` | `true` / `true` |

## Deployment

`.github/workflows/deploy.yml` ("Deploy site") runs for pushes to `main` in this repository, except:

- commits whose message contains `[skip ci]` (GitHub skips them) or `[Statamic]` (the job's condition skips them): Statamic's own content commits, which are already live on the server that made them;
- pushes that change only Markdown files.

It can also be started by hand (**Actions → Deploy site → Run workflow**). The job connects to the server with a deploy-only SSH key that the server restricts to running this repository's `deploy.sh`. It needs the `production` environment and its secrets (`DEPLOY_SSH_HOST`, `DEPLOY_SSH_PORT` (optional), `DEPLOY_SSH_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_SSH_KNOWN_HOSTS`).

`deploy.sh` runs on the server, as the deploy user, from this checkout inside the platform:

1. Takes the platform's deployment lock, so it never overlaps a platform deployment.
2. Stops with "Deploy blocked" if the deploy user cannot write to `.git` or a tracked directory.
3. Checks the site deploy key (path from the platform `.env`) and points `origin` at `git@github-dbs-site:A-deranged-man/dylan-baker.software.git`.
4. Fetches `main` with the site deploy key and updates the checkout safely (next section).
5. `composer install --no-dev`. If it fails, `composer update --no-dev` is tried; if that fails too, the deployment stops before caches and assets are rebuilt. A successful fallback leaves `composer.lock` changed on the server only and prints a warning: run `composer update` locally, test, and commit the lock file. The next deployment restores the committed `composer.lock` first, but only when it is the sole uncommitted change on the server.
6. Clears and rebuilds the Laravel and Statamic caches, then updates the search index (a failure there only warns).
7. `npm ci` and `npm run build`; removes `public/hot`.
8. Warns if `APP_DEBUG` is enabled in the server's `.env`.
9. Resets ownership with the platform's `permissions.sh` (passwordless sudo for that one script).

It does not run database migrations. Its output may appear in a public workflow log, so it prints no local paths (they are replaced with `<platform>` / `<home>`) and names keys by role only.

Run it by hand on the server with `bash deploy.sh` (deploys `main`).

### Setting up automated deployment

The server needs the platform installed first, with `setup.sh --prod` and the deploy user's sudoers rule (see "Setting up automated deployment" in the `dbs-laravel-platform` README). Then generate an SSH key pair without a passphrase for this repository's workflow only, and add its public key to the deploy user's `~/.ssh/authorized_keys` as `restrict,command="/usr/bin/bash <PLATFORM_DIR>/dylan-baker.software/deploy.sh" <public key>`, so it can run nothing but this script.

In this repository's **Settings → Environments**, create a `production` environment limited to the `main` branch and add the secrets `DEPLOY_SSH_KEY` (the private key), `DEPLOY_SSH_HOST`, `DEPLOY_SSH_USER`, `DEPLOY_SSH_PORT` (optional, default 22) and `DEPLOY_SSH_KNOWN_HOSTS`, the line `deploy-target <key type> <key>` made from the server's SSH host public key (for example `/etc/ssh/ssh_host_ed25519_key.pub`) after checking its fingerprint on the server itself, not fetched over the network. Run the workflow once by hand to test it. If `main` requires pull requests, allow the site deploy key to bypass that rule, or Statamic's pushes from the server will be refused.

## Statamic git integration

On the production server, Statamic commits each Control Panel change and pushes it to `main` here:

- `config/statamic/git.php` commits the tracked content paths (`content/`, `users/`, blueprints, fieldsets, forms, `public/assets/` and so on) with the message `<change description> [Statamic] [skip ci]`. The author is the logged-in user, falling back to `STATAMIC_GIT_USER_NAME` / `STATAMIC_GIT_USER_EMAIL`.
- Pushing is controlled by `STATAMIC_GIT_PUSH`; it is enabled only in the server's `.env`.
- The push runs in the platform's PHP container with the site deploy key (read/write deploy key on this repository), provided at runtime as a read-only secret. The container accepts only GitHub's pinned host keys and never prompts.
- With `QUEUE_CONNECTION=sync`, the commit and push happen during the save request.

Keep `STATAMIC_GIT_ENABLED=false` on development machines.

### Content and code changes together

Content is edited on the server and pushed here; code is changed elsewhere and deployed. Pull before you work locally (`git pull`), so your commits sit on top of the latest content.

`deploy.sh` reconciles the server checkout without ever resetting or discarding anything:

| Server checkout | Result |
|---|---|
| Behind GitHub | Fast-forward and deploy. |
| Has Statamic commits not on GitHub (a push failed) and nothing new on GitHub | Kept; warning; deploy continues. |
| Has local commits **and** GitHub has new commits | Stops ("has diverged"). |
| Uncommitted changes that the new commits would overwrite | Stops; nothing discarded. |

To recover from a divergence, on the server as the deploy user, in this checkout:

```bash
../deploy-key-git.sh site fetch origin       # the platform's helper: git with the site deploy key
git log --oneline HEAD...origin/main
git rebase origin/main                       # resolve conflicts if asked: keep the content you want
../deploy-key-git.sh site push origin main
```

then run the workflow again. If Statamic left uncommitted changes, commit them through the Control Panel's Git utility or by hand before deploying.

## Troubleshooting

- `docker compose exec php ssh -T github-dbs-site` (from the platform directory) should answer "Hi A-deranged-man/dylan-baker.software! …". "Permission denied (publickey)" means the site deploy key is not registered here, or lacks write access for pushes.
- `docker compose exec php git -C /var/www/html status` and `git log -3` show Statamic's view of the checkout.
- Content saved but not on GitHub: check `STATAMIC_GIT_ENABLED` / `STATAMIC_GIT_PUSH` in `.env`, run `docker compose exec php php artisan config:cache`, and check `storage/logs/laravel.log` for git errors.
- Deployment errors are explained in the platform README ("Safe updates and conflict recovery").
