# Agent Memory & Project Settings

This document stores important persistent settings and preferences requested by the user. Any AI agent modifying or updating this project must respect and maintain these configurations.

## Persistent Settings

### 1. App Icon
- **Requirement:** For the final release/version, the custom school icon must be used.
- **Current Configuration:** The icon is located in `src-tauri/icons/` and set in `tauri.conf.json` under `bundle.icon`.

### 2. Offline Mode Requirements (No Internet Needed)
- **WebView2 Runtime:**
  - **Requirement:** Must be bundled offline so that clients do not need an internet connection during installation.
  - **Configuration:** Set `"webviewInstallMode": { "type": "offlineInstaller" }` under `bundle.windows.nsis` in [tauri.conf.json](file:///d:/school-management-system-main/src-tauri/tauri.conf.json).
- **Fonts:**
  - **Requirement:** Fonts must be loaded from local files instead of external CDNs.
  - **Configuration:** The project uses the local Tajawal and Cairo fonts from `public/fonts/` loaded via `resources/css/fonts.css` and imported in `resources/css/app.css`. Do not switch to online Google Fonts links.

### 3. Arabic Name & Packaging Targets
- **Requirement:** The app should carry the Arabic name: `"نظام إدارة المدرسة"`.
- **Configuration:**
  - In `tauri.conf.json`, `productName` and `title` are configured to `"نظام إدارة المدرسة"`.
  - Since WiX (MSI) fails to compile when `productName` contains non-ASCII/Unicode characters (e.g., Arabic), `bundle.targets` is set to `["nsis"]` to compile a single Unicode-compliant executable installer (`.exe`) instead.

### 4. Former Students Workflow & Fee Type Fix
- **Fee Type Fix:**
  - The Tauri command `cmd_create_fee` expects the `amount` argument to be of type `f64`. The frontend form input (state `formAmount` is string) must be parsed using `parseFloat()` before sending it to the backend. This is implemented in [Fees.tsx](file:///d:/school-management-system-main/resources/js/Pages/Finance/Fees.tsx).
- **Former Students Grading & Payments:**
  - **Bulk Grading:** An Academic Year selector has been added to [GradesEntry.tsx](file:///d:/school-management-system-main/resources/js/Pages/GradesEntry.tsx) to allow managers/teachers to record grades for previous academic years.
  - **Individual Grading:** A "Record Grades" modal is built in [StudentProfile.tsx](file:///d:/school-management-system-main/resources/js/Pages/StudentProfile.tsx) to let admins select any year, term, and classroom and record/update grades individually.
  - **Payments:** Former students can be searched in the standard receipt page or paid directly via quick links in [FormerStudents.tsx](file:///d:/school-management-system-main/resources/js/Pages/Students/FormerStudents.tsx) and the [StudentProfile.tsx](file:///d:/school-management-system-main/resources/js/Pages/StudentProfile.tsx) header.
  - **Certificates:** Former/inactive students can print certificates. The frontend check blocking inactive students has been removed in [StudentCertificate.tsx](file:///d:/school-management-system-main/resources/js/Pages/StudentCertificate.tsx) and the backend `cmd_get_student_certificate` now returns `is_active`.
  - **Promotion:** When a student is promoted via `cmd_promote_students`, their `is_active` status in the `students` table is updated to `1` (active) to ensure they can proceed to their new classroom in the active year.

### 5. School Branding & Theme Update
- **School Logo and Name:** The branding has been updated to **"مؤسسة بشائر الخير التعليمية الخاصة"** with a new logo asset at `public/images/logo.png` / `public/images/logo.jpg`.
- **Primary Color Scheme:** The UI theme has been shifted from brown/beige to a premium Royal Blue and Sky Blue theme (CSS variables `--color-primary-navy` and `--color-accent-blue` in [app.css](file:///d:/SCHOO_BSHIAR_KHIER/resources/css/app.css)).

### 6. Cash Flow & Expenses Module
- **Database Schema:** A new `withdrawals` table has been added to SQLite via `db.rs` migration to log financial withdrawals and school expenses.
- **Backend Commands:** Rust commands registered in `lib.rs` and implemented in `commands.rs` are `cmd_get_withdrawals`, `cmd_create_withdrawal`, `cmd_delete_withdrawal`, and `cmd_get_cashflow_stats`.
- **Frontend Page:** [CashFlow.tsx](file:///d:/SCHOO_BSHIAR_KHIER/resources/js/Pages/Finance/CashFlow.tsx) displays transaction history, charts, and key performance indicators. The layout is optimized to fit exactly on a single A4 page when printing using CSS `@media print` directives.

### 7. Interactive Certificate Editor & Bulk Printing
- **Unified Template:** A new royal blue/gold luxury background image is located at `public/images/cert_bg.png` (replacing the old `kg.jpg` and `saf.jpg` backgrounds).
- **Persistent Configurations:** Coordinates, hidden fields, and custom text modifications are stored in the database settings table under the key `cert_layout_positions`.
- **Dynamic Subject Tables:** Subject lists are generated dynamically based on active databases scores, supporting any level classroom and subjects count automatically (up to 6 rows).
- **Individual Draggable Elements:** Every single cell and label (Student Name, ID, Class, Subject Grades, Average, Appreciation, Remarks, and Signatures) is individually draggable using smooth pointer gestures, and resizable via range sliders.
- **Modifying & Deleting Fields:** Users can click on any text block to customize its text dynamically or hide (delete) it from printing, with a quick-restore drawer panel to bring them back.
- **Pages:** [BulkCertificates.tsx](file:///d:/SCHOO_BSHIAR_KHIER/resources/js/Pages/Reports/BulkCertificates.tsx) for level-based printing and [StudentCertificate.tsx](file:///d:/SCHOO_BSHIAR_KHIER/resources/js/Pages/StudentCertificate.tsx) for individual print views.

