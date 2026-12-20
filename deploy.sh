#!/bin/bash
# deploy.sh - Deploy the dylan-baker.software repository on the server.
#
# Lives in the site checkout, which sits inside the dbs-laravel-platform
# checkout (./dylan-baker.software). Run by the GitHub Actions workflow through a
# restricted SSH key whose forced command is this script, or by hand:
#   bash deploy.sh [branch]        (default: main)
#
# Output can end up in a public workflow log, so local paths are redacted and
# keys are named by role only. Never add `set -x` here.

SITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLATFORM_DIR="$(cd "$SITE_DIR/.." && pwd)"

main() {
  set -euo pipefail
  local branch="${1:-main}" unwritable uncommitted

  if ! git check-ref-format --branch "$branch" >/dev/null 2>&1; then
    dbs_error "Invalid branch name."
    return 1
  fi

  cd "$PLATFORM_DIR"
  dbs_acquire_deploy_lock

  echo "=== Deploying dylan-baker.software ($branch) ==="

  # Pre-flight: stop with a readable message if the deploy user cannot write
  # where git needs to, instead of failing halfway through the update. Checks
  # every directory in .git, the files in .git that git rewrites in place
  # (FETCH_HEAD, reflogs; object files are read-only by design), and every
  # tracked directory in the working tree. It reports drift, it does not repair it.
  unwritable=$(
    cd "$SITE_DIR" || exit 1
    {
      find .git \( -type d -o ! -path '.git/objects/*' \) ! -writable
      { printf '.\0'; git ls-tree -rdz --name-only HEAD | sed -z 's|^|./|'; } \
        | xargs -0 sh -c 'find "$@" -maxdepth 0 ! -writable' sh
    } 2>/dev/null | head -20
  ) || true
  if [ -n "$unwritable" ]; then
    echo ""
    dbs_error "Deploy blocked: these paths in the site checkout are not writable by the deploy user."
    echo "Fix ownership on the server (sudo bash permissions.sh in the platform directory), then deploy again."
    echo ""
    echo "$unwritable"
    return 1
  fi

  dbs_require_key site
  dbs_ensure_origin "$SITE_DIR" site set

  # A previous deployment's composer update fallback (below) rewrites
  # composer.lock on the server, which would block every later update. Restore
  # it, but only when it is the only change to tracked files: anything else may
  # be real work (such as Statamic content), so it is left alone. Untracked
  # files do not matter here (the fast-forward reports any that are in the way).
  uncommitted="$(git -C "$SITE_DIR" status --porcelain --untracked-files=no)"
  if [ "$uncommitted" = " M composer.lock" ]; then
    echo "Restoring composer.lock (changed on the server by an earlier composer update fallback)..."
    git -C "$SITE_DIR" checkout HEAD -- composer.lock
  fi

  # Keeps local commits (Statamic content not yet pushed) and stops on
  # divergence or conflicting uncommitted changes; never resets or discards.
  dbs_sync_checkout "$SITE_DIR" "$branch" "site"

  # Install the locked dependencies (no dev dependencies in production).
  # If that fails, fall back to composer update; if that fails too, stop before
  # caches and assets are rebuilt. The fallback changes composer.lock on the
  # server only: commit a working lock file to the repository to stop relying on it.
  local composer_flags=(
    --no-dev
    --prefer-dist
    --no-interaction
    --no-progress
    --optimize-autoloader
    --working-dir=/var/www/html
  )
  echo "Running composer install..."
  if ! docker compose exec -T php composer install "${composer_flags[@]}"; then
    echo ""
    dbs_warn "composer install failed. Trying composer update..."
    if ! docker compose exec -T php composer update "${composer_flags[@]}"; then
      echo ""
      dbs_error "composer install and composer update both failed."
      dbs_error "Deployment aborted before caches and assets were rebuilt."
      return 1
    fi
    dbs_warn "composer update succeeded, so the server now runs dependency versions that differ from composer.lock in the repository. Run composer update locally, test, and commit composer.lock."
  fi

  # Run database migrations (optional)
  # echo "Running migrations..."
  # docker compose exec -T php php /var/www/html/artisan migrate --force

  # Clear and re-cache Laravel/Statamic config
  echo "Clearing caches..."
  docker compose exec -T php php /var/www/html/artisan config:clear
  docker compose exec -T php php /var/www/html/artisan cache:clear
  docker compose exec -T php php /var/www/html/artisan statamic:stache:clear 2>/dev/null || true
  docker compose exec -T php php /var/www/html/artisan config:cache
  docker compose exec -T php php /var/www/html/artisan route:cache
  docker compose exec -T php php /var/www/html/artisan view:cache

  # Rebuild the search index. Not fatal: the previous index keeps working.
  echo "Updating search index..."
  docker compose exec -T php php /var/www/html/artisan statamic:search:update --all --no-interaction \
    || dbs_warn "The search index could not be updated. Deployment continues."

  # Build front-end assets from the lock file (npm ci never rewrites package-lock.json)
  echo "Building production assets..."
  docker compose exec -T node npm ci --no-audit --no-fund
  docker compose exec -T node npm run build

  # Remove Vite HMR hot file if present
  rm -f "$SITE_DIR/public/hot"

  # Debug mode shows stack traces and environment details to visitors.
  if grep -qiE '^APP_DEBUG="?(true|1|on|yes)"?[[:space:]]*$' "$SITE_DIR/.env" 2>/dev/null; then
    dbs_warn "APP_DEBUG is enabled in the site .env on this server. Set APP_DEBUG=false unless this is a private test server."
  fi

  dbs_fix_permissions

  echo "=== Site deployment complete ==="
}

if [ ! -r "$PLATFORM_DIR/lib/github-ssh.sh" ]; then
  echo "ERROR: this checkout must sit inside the dbs-laravel-platform checkout (lib/github-ssh.sh not found)."
  exit 1
fi
DBS_PLATFORM_DIR="$PLATFORM_DIR"
DBS_PUBLIC_LOG=1
# shellcheck source=/dev/null
source "$PLATFORM_DIR/lib/github-ssh.sh"
if [ "$DBS_SITE_DIR" != "$SITE_DIR" ]; then
  echo "ERROR: this checkout must be the platform's ./dylan-baker.software directory."
  exit 1
fi

main "$@" 2>&1 | dbs_redact
exit "${PIPESTATUS[0]}"
