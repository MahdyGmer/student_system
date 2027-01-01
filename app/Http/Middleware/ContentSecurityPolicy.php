<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class ContentSecurityPolicy
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);

        $csp = [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data:",
            "font-src 'self' data:",
            "connect-src 'self' http://127.0.0.1:*",
            "frame-src 'none'",
            "frame-ancestors 'self'",
            "object-src 'none'",
            "base-uri 'self'",
        ];

        // السماح باتصالات Vite والـ Hot Reload في البيئة المحلية أو عند تشغيل خادم تطوير Vite (ملف hot موجود)
        if (app()->environment('local') || file_exists(public_path('hot'))) {
            $csp = [
                "default-src 'self' http://localhost:* http://127.0.0.1:*",
                "script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:* http://127.0.0.1:*",
                "style-src 'self' 'unsafe-inline' http://localhost:* http://127.0.0.1:*",
                "img-src 'self' data: http://localhost:* http://127.0.0.1:*",
                "font-src 'self' data: http://localhost:* http://127.0.0.1:*",
                "connect-src 'self' ws://localhost:* ws://127.0.0.1:* http://localhost:* http://127.0.0.1:*",
                "frame-src 'none'",
                "frame-ancestors 'self'",
                "object-src 'none'",
                "base-uri 'self'",
            ];
        }

        $response->headers->set('Content-Security-Policy', implode('; ', $csp));

        return $response;
    }
}