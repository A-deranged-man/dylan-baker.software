<?php

/**
 * Configures Laravel to trust all proxies.
 *
 * The site runs behind a reverse proxy, so Laravel must honour forwarded
 * headers (X-Forwarded-For, X-Forwarded-Proto, X-Forwarded-Host).
 * Without this, Laravel generates http:// URLs and triggers mixed-content errors.
 *
 * This script is run once during setup and modifies bootstrap/app.php.
 */

$file = '/var/www/html/bootstrap/app.php';

if (!file_exists($file)) {
    fwrite(STDERR, "Error: $file not found.\n");
    exit(1);
}

$contents = file_get_contents($file);

$search = <<<'PHP'
->withMiddleware(function (Middleware $middleware) {
        //
    })
PHP;

$replace = <<<'PHP'
->withMiddleware(function (Middleware $middleware) {
        $middleware->trustProxies(at: '*');
    })
PHP;

if (str_contains($contents, '$middleware->trustProxies')) {
    echo "TrustProxies is already configured — skipping.\n";
    exit(0);
}

$updated = str_replace($search, $replace, $contents);

if ($updated === $contents) {
    fwrite(STDERR, "Warning: Could not find the withMiddleware placeholder in $file.\n");
    fwrite(STDERR, "You may need to manually add: \$middleware->trustProxies(at: '*');\n");
    exit(1);
}

file_put_contents($file, $updated);
echo "Configured Laravel to trust all proxies.\n";

