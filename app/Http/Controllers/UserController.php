<?php

namespace App\Http\Controllers;

use App\Models\User;
use Spatie\Permission\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Illuminate\Validation\Rules;

class UserController extends Controller
{
    public function index()
    {
        return Inertia::render('Users', [
            'users' => User::orderBy('created_at', 'desc')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => ['required', 'string', 'min:8'],
            'role' => 'required|string|in:admin,teacher,registrar,auditor',
            'permissions' => 'nullable|array',
        ]);

        $user = DB::transaction(function () use ($request) {
            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'role' => $request->role,
                'must_change_password' => false,
                'permissions' => $request->permissions,
            ]);
            $user->assignRole($request->role);
            return $user;
        });

        return redirect()->back()->with('success', 'تم إضافة المستخدم الجديد بنجاح!');
    }

    public function update(Request $request, User $user)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users,email,' . $user->id,
            'role' => 'required|string|in:admin,teacher,registrar,auditor',
            'permissions' => 'nullable|array',
        ]);

        $user->update([
            'name' => $request->name,
            'email' => $request->email,
            'role' => $request->role,
            'permissions' => $request->permissions,
        ]);
        $user->syncRoles([$request->role]);

        if ($request->filled('password')) {
            $user->update([
                'password' => Hash::make($request->password)
            ]);
        }

        return redirect()->back()->with('success', 'تم تحديث بيانات المستخدم بنجاح!');
    }

    public function destroy(User $user)
    {
        if (auth()->user()->role !== 'admin') {
            return redirect()->back()->with('error', 'فقط المدير يمكنه حذف المستخدمين!');
        }

        if ($user->id === auth()->id()) {
            return redirect()->back()->with('error', 'لا يمكنك حذف حسابك الذي تسجل به الدخول حالياً!');
        }

        $user->forceDelete();

        return redirect()->back()->with('success', 'تم حذف المستخدم بنجاح!');
    }
}