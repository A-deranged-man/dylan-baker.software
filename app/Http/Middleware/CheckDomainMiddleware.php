<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckDomainMiddleware
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->getHost() === 'scott-ryves.com') {
            $pathToFile = public_path('scott-ryves/index.html');
            if (file_exists($pathToFile)) {
                return response()->file($pathToFile);
            } else {
                abort(404, 'File not found');
            }
        }

        return $next($request);
    }
}
