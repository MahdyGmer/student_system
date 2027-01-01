<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckPasswordChange
{
    public function handle(Request $request, Closure $next): Response
    {
        if (auth()->check() && auth()->user()->must_change_password) {
            if (
                !$request->is('profile') &&
                !$request->routeIs('profile.update') &&
                !$request->routeIs('password.update') &&
                !$request->routeIs('logout')
            ) {
                return redirect()->route('profile.edit')
                    ->with('warning', 'يجب عليك تغيير كلمة المرور الافتراضية قبل المتابعة');
            }
        }

        return $next($request);
    }
}
