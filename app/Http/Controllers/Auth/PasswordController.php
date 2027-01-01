<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

class PasswordController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password'         => ['required', Password::defaults(), 'confirmed'],
        ]);

        $request->user()->update([
            'password'             => Hash::make($validated['password']),
            'must_change_password' => false, // إزالة إلزامية تغيير كلمة المرور
        ]);

        return redirect()->route('dashboard')
            ->with('success', 'تم تحديث كلمة المرور بنجاح، يمكنك الآن استخدام النظام.');
    }
}