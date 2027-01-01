# Plan 001: Remove dead "Forgot Password" link and unused Laravel-template auth pages

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 750cf8f..HEAD -- resources/js/Pages/Auth/`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: correctness
- **Planned at**: commit `750cf8f`, 2026-07-08

## Why this matters

The login page currently contains a "Forgot Password?" (نسيت كلمة المرور؟) link that points to `/forgot-password`. However, `/forgot-password` is not registered in [RoutesConfig.tsx](file:///d:/SCHOO_BSHIAR_KHIER/resources/js/RoutesConfig.tsx). Furthermore, clicking it or submitting the forgot password form attempts to invoke a non-existent Tauri Rust backend command `cmd_forgot_password`.
Since this application is a local, offline desktop Tauri app, sending password reset emails is not supported or feasible. If users forget their passwords, they must contact the system administrator to reset them. 
Removing this link and deleting the unused auth templates prevents user confusion, prevents routing errors, and reduces dead code in the project.

## Current state

- **In-scope files**:
  - `resources/js/Pages/Auth/Login.tsx` — Login form component; contains the dead link on line 112-114.
  - `resources/js/Pages/Auth/ForgotPassword.tsx` — Unused password request form.
  - `resources/js/Pages/Auth/ResetPassword.tsx` — Unused password reset form.
  - `resources/js/Pages/Auth/VerifyEmail.tsx` — Unused email verification view.
  - `resources/js/Pages/Auth/ConfirmPassword.tsx` — Unused password confirmation view.
  - `resources/js/Pages/Auth/Register.tsx` — Unused registration form.

Excerpts from [Login.tsx](file:///d:/SCHOO_BSHIAR_KHIER/resources/js/Pages/Auth/Login.tsx#L110-L115):
```tsx
                                <div className="flex justify-between items-center px-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest">كلمة المرور</label>
                                    {(canResetPassword ?? true) && (
                                        <Link to="/forgot-password" className="text-xs font-bold text-accent-blue hover:text-primary-navy transition-colors hover:underline">نسيت كلمة المرور؟</Link>
                                    )}
                                </div>
```

And line 153-155:
```tsx
                    <p className="text-center text-slate-400 text-sm font-bold">
                        لا تملك حساباً؟ اتصل بإدارة المدرسة
                    </p>
```

## Commands you will need

| Purpose   | Command            | Expected on success |
|-----------|--------------------|---------------------|
| Build     | `npm run build`    | exit 0, built in ~7s|
| Typecheck | `npx tsc --noEmit` | exit 0, no errors   |

## Scope

**In scope**:
- `resources/js/Pages/Auth/Login.tsx`
- `resources/js/Pages/Auth/ForgotPassword.tsx`
- `resources/js/Pages/Auth/ResetPassword.tsx`
- `resources/js/Pages/Auth/VerifyEmail.tsx`
- `resources/js/Pages/Auth/ConfirmPassword.tsx`
- `resources/js/Pages/Auth/Register.tsx`

**Out of scope**:
- `resources/js/contexts/AuthContext.tsx`
- `resources/js/RoutesConfig.tsx`

## Steps

### Step 1: Remove "Forgot Password" link from Login.tsx

Modify `resources/js/Pages/Auth/Login.tsx` to remove the "Forgot Password?" link entirely, keeping only the label for Password.

Change:
```tsx
                                <div className="flex justify-between items-center px-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest">كلمة المرور</label>
                                    {(canResetPassword ?? true) && (
                                        <Link to="/forgot-password" className="text-xs font-bold text-accent-blue hover:text-primary-navy transition-colors hover:underline">نسيت كلمة المرور؟</Link>
                                    )}
                                </div>
```
To:
```tsx
                                <div className="flex justify-between items-center px-2">
                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest">كلمة المرور</label>
                                </div>
```
Also remove the import of `Link` if it is no longer used in `Login.tsx` (or keep it if it's used elsewhere, e.g. on line 3).

**Verify**: `npx tsc --noEmit` returns no errors.

### Step 2: Delete unused files

Delete the following unused files from the filesystem:
- `resources/js/Pages/Auth/ForgotPassword.tsx`
- `resources/js/Pages/Auth/ResetPassword.tsx`
- `resources/js/Pages/Auth/VerifyEmail.tsx`
- `resources/js/Pages/Auth/ConfirmPassword.tsx`
- `resources/js/Pages/Auth/Register.tsx`

**Verify**: Run `git status` to verify they are marked as deleted.

### Step 3: Run full typecheck and build

Run the typecheck and build commands to make sure everything compiles properly.

**Verify**:
- `npx tsc --noEmit` exits with 0.
- `npm run build` exits with 0.

## Done criteria

- [ ] The "Forgot Password?" link is removed from `resources/js/Pages/Auth/Login.tsx`.
- [ ] Unused auth components (`ForgotPassword.tsx`, `ResetPassword.tsx`, `VerifyEmail.tsx`, `ConfirmPassword.tsx`, `Register.tsx`) are deleted from the disk.
- [ ] `npx tsc --noEmit` exits with 0.
- [ ] `npm run build` exits with 0.

## STOP conditions

- If `ForgotPassword` or other deleted components are imported anywhere in the active routes (check `RoutesConfig.tsx`), stop and report.
