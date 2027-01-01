const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn, execSync, exec } = require('child_process');
const http = require('http');
const https = require('https');
const fs = require('fs');
const net = require('net');

let phpServer;
let mainWindow;
let logPath;
let selectedPort = 8123;

// منع تشغيل أكثر من نسخة
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}

function getLogPath() {
    if (!logPath) {
        logPath = path.join(app.getPath('userData'), 'desktop_debug.log');
    }
    return logPath;
}

function ensureLaravelDirs() {
    const laravelRoot = path.join(__dirname, '..');
    const dirs = [
        path.join(laravelRoot, 'bootstrap', 'cache'),
        path.join(laravelRoot, 'storage', 'framework', 'cache'),
        path.join(laravelRoot, 'storage', 'framework', 'sessions'),
        path.join(laravelRoot, 'storage', 'framework', 'views'),
        path.join(laravelRoot, 'storage', 'logs'),
    ];

    dirs.forEach(dir => {
        if (!fs.existsSync(dir)) {
            try {
                fs.mkdirSync(dir, { recursive: true });
                logToFile(`Created missing Laravel directory: ${dir}`);
            } catch (err) {
                logToFile(`Failed to create directory ${dir}: ${err.message}`);
            }
        }
        try {
            const testFile = path.join(dir, '.write_test');
            fs.writeFileSync(testFile, '');
            fs.unlinkSync(testFile);
        } catch (err) {
            logToFile(`No write permission for directory ${dir}: ${err.message}`);
        }
    });
}

function logToFile(message) {
    const time = new Date().toISOString();
    try {
        const logPath = getLogPath();
        const maxSize = 2 * 1024 * 1024;

        if (fs.existsSync(logPath) && fs.statSync(logPath).size > maxSize) {
            const content = fs.readFileSync(logPath, 'utf8');
            const lines = content.trim().split('\n');
            const kept = lines.slice(-500).join('\n');
            fs.writeFileSync(logPath, kept + '\n');
        }

        fs.appendFileSync(logPath, `[${time}] ${message}\n`);
        console.log(`[LOG] ${message}`);
    } catch (e) {
        console.error('Failed to write log:', e);
    }
}

function getLastLogLines(numLines = 15) {
    try {
        const file = getLogPath();
        if (!fs.existsSync(file)) return 'No logs found.';
        const content = fs.readFileSync(file, 'utf8');
        const lines = content.trim().split('\n');
        return lines.slice(-numLines).join('\n');
    } catch (err) {
        return `Failed to read logs: ${err.message}`;
    }
}

function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function downloadFile(fileUrl, destPath) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(destPath);

        const get = (url) => {
            const client = url.startsWith('https') ? https : http;
            client.get(url, (response) => {
                if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
                    get(response.headers.location);
                    return;
                }

                if (response.statusCode !== 200) {
                    reject(new Error(`Status Code ${response.statusCode}`));
                    return;
                }

                response.pipe(file);

                file.on('finish', () => {
                    file.close();
                    resolve();
                });
            }).on('error', (err) => {
                fs.unlink(destPath, () => {});
                reject(err);
            });
        };

        get(fileUrl);
    });
}

function installVcRedist(redistPath) {
    return new Promise((resolve, reject) => {
        exec(`"${redistPath}" /install /passive /norestart`, (error, stdout, stderr) => {
            if (error) {
                reject(error);
                return;
            }
            resolve();
        });
    });
}

function checkVcRedist() {
    const sys32Path = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
    const vcruntime = path.join(sys32Path, 'vcruntime140.dll');
    const msvcp = path.join(sys32Path, 'msvcp140.dll');
    const status = fs.existsSync(vcruntime) && fs.existsSync(msvcp);
    logToFile(`Checking Visual C++ Redistributable... Found: ${status}`);
    return status;
}

function findPhpPath() {
    const possiblePaths = [
        path.join(process.resourcesPath, 'php', 'php.exe'),
        path.join(__dirname, 'php', 'php.exe'),
    ];

    for (const phpPath of possiblePaths) {
        if (fs.existsSync(phpPath)) {
            logToFile(`PHP found at: ${phpPath}`);
            return phpPath;
        }
    }
    logToFile('Portable PHP not found in any path.');
    return null;
}

// البحث عن مثبت VC Redist المضمّن في النسخة الموزّعة
function findBundledVcRedist() {
    const bundledPaths = [
        path.join(process.resourcesPath, 'vc_redist', 'vc_redist.x64.exe'),
        path.join(__dirname, 'vc_redist', 'vc_redist.x64.exe'),
    ];
    for (const p of bundledPaths) {
        if (fs.existsSync(p)) {
            logToFile(`Bundled VC Redist found at: ${p}`);
            return p;
        }
    }
    logToFile('Bundled VC Redist not found.');
    return null;
}

// البحث عن منفذ متاح (8123-8135)
function findAvailablePort(startPort, callback) {
    const server = net.createServer();
    server.listen(startPort, '127.0.0.1', () => {
        const port = server.address().port;
        server.close(() => callback(port));
    });
    server.on('error', () => {
        if (startPort < 8135) {
            findAvailablePort(startPort + 1, callback);
        } else {
            callback(null);
        }
    });
}

function setupDatabase(phpPath) {
    const dbPath = path.join(__dirname, '..', 'database', 'database.sqlite');
    const artisanPath = path.join(__dirname, '..', 'artisan');

    logToFile(`Database file location: ${dbPath}`);

    try {
        const driveLetter = path.parse(dbPath).root;
        const result = execSync(`wmic logicaldisk where "DeviceID='${driveLetter.replace('\\', '')}'" get FreeSpace /format:value`, { timeout: 5000 });
        const match = result.toString().match(/FreeSpace=(\d+)/);
        if (match) {
            const freeBytes = parseInt(match[1], 10);
            const freeMB = Math.round(freeBytes / (1024 * 1024));
            logToFile(`Free disk space on ${driveLetter}: ${freeMB} MB`);
            if (freeMB < 100) {
                logToFile(`Warning: Low disk space (${freeMB} MB). Backup and database operations may fail.`);
            }
        }
    } catch (err) {
        logToFile(`Could not check disk space: ${err.message}`);
    }

    const dbDir = path.dirname(dbPath);
    if (!fs.existsSync(dbDir)) {
        try {
            fs.mkdirSync(dbDir, { recursive: true });
            logToFile(`Created missing database directory: ${dbDir}`);
        } catch (err) {
            logToFile(`Failed to create database directory: ${err.message}`);
        }
    }

    if (!fs.existsSync(dbPath)) {
        logToFile('Creating database file because it was missing...');
        try {
            fs.writeFileSync(dbPath, '');
        } catch (err) {
            logToFile(`Failed to create database file: ${err.message}`);
        }
    }

    const hotPath = path.join(__dirname, '..', 'public', 'hot');
    if (fs.existsSync(hotPath)) {
        try {
            fs.unlinkSync(hotPath);
            logToFile('Deleted public/hot file.');
        } catch (err) {
            logToFile(`Failed to delete hot file: ${err.message}`);
        }
    }

    const isNewDb = !fs.existsSync(dbPath) || fs.statSync(dbPath).size === 0;
    if (isNewDb) {
        logToFile('Database is new/empty.');
        fs.writeFileSync(dbPath, '');

        logToFile('Generating unique APP_KEY for this installation...');
        try {
            execSync(`"${phpPath}" "${artisanPath}" key:generate --force`, {
                cwd: path.join(__dirname, '..'),
                env: { ...process.env, DB_CONNECTION: 'sqlite', DB_DATABASE: dbPath }
            });
            logToFile('APP_KEY generated successfully.');
        } catch (err) {
            logToFile(`APP_KEY generation error: ${err.message}`);
        }
    }

    logToFile('Running artisan migrations...');
    try {
        const seedFlag = isNewDb ? ' --seed' : '';
        execSync(`"${phpPath}" "${artisanPath}" migrate --force --no-interaction${seedFlag}`, {
            cwd: path.join(__dirname, '..'),
            env: { ...process.env, DB_CONNECTION: 'sqlite', DB_DATABASE: dbPath }
        });
        logToFile(`Migrations completed successfully.`);

        const storageLink = execSync(`"${phpPath}" "${artisanPath}" storage:link --force --no-interaction`, {
            cwd: path.join(__dirname, '..'),
            env: { ...process.env, DB_CONNECTION: 'sqlite', DB_DATABASE: dbPath }
        });
        logToFile(`Storage link created successfully.`);

        // إعداد قاعدة بيانات المهام (queue)
        execSync(`"${phpPath}" "${artisanPath}" app:setup-queue --no-interaction`, {
            cwd: path.join(__dirname, '..'),
            env: { ...process.env, DB_CONNECTION: 'sqlite', DB_DATABASE: dbPath }
        });
        logToFile(`Queue database setup completed.`);
    } catch (err) {
        logToFile(`Migration error: ${err.message}`);
        if (err.stderr) logToFile(`Stderr:\n${err.stderr.toString().trim()}`);
        if (err.stdout) logToFile(`Stdout:\n${err.stdout.toString().trim()}`);
    }
}

function startPhpServer() {
    const phpPath = findPhpPath();

    if (!phpPath) {
        showError('PHP غير موجود', 'لم يتم العثور على PHP المدمج. يرجى التأكد من وجود مجلد php داخل مجلد التطبيق.');
        return;
    }

    const manifestPath = path.join(__dirname, '..', 'public', 'build', 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
        showError('ملفات النظام مفقودة', 'لم يتم العثور على ملفات الواجهة الأمامية (public/build/manifest.json). يرجى إعادة تثبيت النظام.');
        return;
    }

    ensureLaravelDirs();
    setupDatabase(phpPath);

    const artisanPath = path.join(__dirname, '..', 'artisan');

    const laravelRoot = path.join(__dirname, '..');
    const publicDir = path.join(laravelRoot, 'public');
    const routerScript = path.join(laravelRoot, 'server.php');

    logToFile(`Spawning PHP Built-in Server on port ${selectedPort}...`);
    logToFile(`Document root: ${publicDir}`);
    logToFile(`Router script: ${routerScript}`);

    // تشغيل سيرفر PHP المدمج مباشرة بدون المرور عبر artisan serve
    // هذا يتجنب مشكلة proc_open لأن Symfony\Process لن يُستدعى أبداً
    const serverArgs = [
        '-S', `127.0.0.1:${selectedPort}`,
        '-t', publicDir,
    ];

    // استخدام router script لارافل إن وُجد (يعمل كـ .htaccess)
    if (fs.existsSync(routerScript)) {
        serverArgs.push(routerScript);
        logToFile('Using Laravel server.php router script.');
    } else {
        logToFile('Warning: server.php not found. Serving static files only.');
    }

    phpServer = spawn(phpPath, serverArgs, {
        cwd: laravelRoot,
        detached: false,
    });

    phpServer.stdout.on('data', (data) => {
        logToFile(`[PHP Server] ${data.toString().trim()}`);
    });

    phpServer.stderr.on('data', (data) => {
        logToFile(`[PHP Server] ${data.toString().trim()}`);
    });

    phpServer.on('error', (err) => {
        logToFile(`PHP Server Spawn Error: ${err.message}`);
    });

    phpServer.on('close', (code) => {
        logToFile(`[PHP Server] Process exited with code: ${code}`);
        phpServer = null;
    });

    logToFile(`PHP Server spawned on port ${selectedPort}`);

    // تشغيل queue worker في وضع sync لتجنب قفل قاعدة البيانات
    // يمكن تفعيل worker المنفصل عبر تغيير QUEUE_CONNECTION في .env
    logToFile('Queue worker disabled (using sync mode for SQLite safety).');
}

function showError(title, message, showLogs = false) {
    let logsHtml = '';
    if (showLogs) {
        const logs = getLastLogLines(20);
        logsHtml = `
            <div style="margin-top: 15px; text-align: left; background: #020617; padding: 12px; border-radius: 8px; border: 1px solid #1e293b; max-height: 220px; overflow-y: auto;">
                <p style="margin: 0 0 5px 0; font-weight: bold; color: #3b82f6; font-size: 13px;">Server Log:</p>
                <pre style="margin: 0; font-family: Consolas, monospace; font-size: 11px; color: #94a3b8; white-space: pre-wrap; word-break: break-all;">${escapeHtml(logs)}</pre>
            </div>
        `;
    }

    if (mainWindow) {
        mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`
            <html dir="rtl"><head><meta charset="utf-8">
            <style>body{font-family:Segoe UI, Tahoma, Geneva, Verdana, sans-serif;background:#0f172a;color:white;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;}
            .card{background:#1e293b;padding:40px;border-radius:16px;max-width:650px;box-shadow:0 10px 25px rgba(0,0,0,0.5);border:1px solid #334155; width: 90%;}
            h1{color:#f87171;font-size:24px;margin-bottom:16px;}p{color:#94a3b8;line-height:1.6;font-size:16px;}
            .btn { display: inline-block; background: #3b82f6; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 14px; margin-top: 15px; border: none; cursor: pointer; }
            .btn:hover { background: #2563eb; }
            </style>
            </head><body><div class="card">
            <h1>${title}</h1>
            <p>${message}</p>
            ${logsHtml}
            <button class="btn" onclick="window.location.reload()">إعادة المحاولة</button>
            </div></body></html>
        `));
    }
}

function scheduleAutoBackup() {
    const backupDir = path.join(__dirname, '..', 'storage', 'app', 'backups');
    if (!fs.existsSync(backupDir)) {
        try { fs.mkdirSync(backupDir, { recursive: true }); } catch(e) {}
    }

    const doBackup = () => {
        const phpPath = findPhpPath();
        const artisanPath = path.join(__dirname, '..', 'artisan');
        if (!phpPath || !fs.existsSync(artisanPath)) return;

        const date = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const backupFile = path.join(backupDir, `auto_${date}.sqlite`);
        const dbPath = path.join(__dirname, '..', 'database', 'database.sqlite');

        try {
            // WAL checkpoint + disconnect لضمان نسخة سليمة
            try {
                execSync(`"${phpPath}" "${artisanPath}" tinker --execute="DB::statement('PRAGMA wal_checkpoint(TRUNCATE)');DB::disconnect('sqlite');"`, {
                    cwd: path.join(__dirname, '..'),
                    timeout: 5000
                });
            } catch(e) {}

            fs.copyFileSync(dbPath, backupFile);
            logToFile(`Auto-backup created: ${path.basename(backupFile)}`);

            const files = fs.readdirSync(backupDir)
                .filter(f => f.startsWith('auto_') && f.endsWith('.sqlite'))
                .map(f => ({ name: f, time: fs.statSync(path.join(backupDir, f)).mtimeMs }))
                .sort((a, b) => b.time - a.time);

            if (files.length > 7) {
                files.slice(7).forEach(f => {
                    fs.unlinkSync(path.join(backupDir, f.name));
                    logToFile(`Removed old auto-backup: ${f.name}`);
                });
            }
        } catch (err) {
            logToFile(`Auto-backup failed: ${err.message}`);
        }
    };

    setTimeout(doBackup, 10 * 60 * 1000);
    global.autoBackupInterval = setInterval(doBackup, 24 * 60 * 60 * 1000);
    logToFile('Auto-backup scheduled every 24 hours');
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        title: "School Management System",
        icon: path.join(__dirname, '..', 'public', 'images', 'logo.png'),
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
        },
    });

    mainWindow.maximize();
    mainWindow.show();

    try {
        fs.writeFileSync(getLogPath(), `--- Application Launch (Ready) ---\n`);
    } catch(e) {}

    let retries = 0;
    const maxRetries = 60;

    const checkServer = () => {
        if (retries >= maxRetries) {
            logToFile('Server check timed out.');
            showError('فشل تشغيل السيرفر', 'استغرق النظام وقتاً طويلاً للتشغيل. يرجى إغلاق التطبيق والمحاولة مرة أخرى.', true);
            return;
        }
        retries++;

        http.get(`http://127.0.0.1:${selectedPort}`, (res) => {
            logToFile(`Server responded with status: ${res.statusCode}. Loading application URL.`);
            mainWindow.loadURL(`http://127.0.0.1:${selectedPort}`);
            scheduleAutoBackup();
        }).on('error', (err) => {
            if (retries === maxRetries) {
                logToFile(`Final connection attempt failed: ${err.message}`);
            }
            setTimeout(checkServer, 500);
        });
    };

    const startSystemFlow = () => {
        mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`
            <html dir="rtl"><head><meta charset="utf-8">
            <style>body{font-family:Arial;background:#0f172a;color:white;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}
            .loader{border:4px solid #334155;border-top:4px solid #3b82f6;border-radius:50%;width:40px;height:40px;animation:spin 1s linear infinite;margin:0 auto 20px;}
            @keyframes spin{0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}
            .text{font-size:20px;color:#94a3b8;}</style>
            </head><body><div style="text-align:center;">
            <div class="loader"></div>
            <div class="text">جاري تشغيل النظام...</div>
            </div></body></html>
        `));

        startPhpServer();
        checkServer();
    };

    function showVcRedistPage(errorMessage = null) {
        // التحقق مسبقاً من وجود الملف المضمّن لتخصيص الرسائل
        const hasBundled = !!findBundledVcRedist();
        let errorHtml = '';
        if (errorMessage) {
            errorHtml = `<p style="color: #f87171; font-size: 14px; margin-top: 10px;">${errorMessage}</p>`;
        }

        const installNote = hasBundled
            ? `<p style="font-size: 14px; color: #22c55e; margin-bottom: 0;">✅ الملف المدمج متوفر — سيتم التثبيت بدون إنترنت</p>`
            : `<p style="font-size: 14px; color: #64748b;">يرجى الاتصال بالإنترنت أول مرة فقط، ثم الضغط على زر التثبيت أدناه.</p>`;

        mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`
            <html dir="rtl"><head><meta charset="utf-8">
            <style>
                body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: white; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center; }
                .card { background: #1e293b; padding: 40px; border-radius: 16px; max-width: 550px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); border: 1px solid #334155; }
                h1 { color: #f59e0b; font-size: 24px; margin-bottom: 16px; }
                p { color: #94a3b8; line-height: 1.6; font-size: 16px; margin-bottom: 24px; }
                .btn { display: inline-block; background: #3b82f6; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; transition: background 0.2s; border: none; cursor: pointer; margin: 5px; }
                .btn:hover { background: #2563eb; }
                .btn-secondary { background: #475569; }
                .btn-secondary:hover { background: #334155; }
                .loader { display: none; border: 4px solid #334155; border-top: 4px solid #3b82f6; border-radius: 50%; width: 30px; height: 30px; animation: spin 1s linear infinite; margin: 20px auto 0; }
                @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            </style>
            </head><body><div class="card">
            <h1>⚠️ ملفات تشغيل النظام ناقصة</h1>
            <p>يحتاج النظام إلى تثبيت حزمة <strong>Microsoft Visual C++ Redistributable</strong> لكي يتمكن من تشغيل قاعدة البيانات والسيرفر المحلي بنجاح.</p>
            ${installNote}
            ${errorHtml}
            <div id="actions" style="margin-top: 20px;">
                <a href="app://install-vc" class="btn" onclick="showLoading()">تثبيت الحزمة</a>
                <a href="app://skip-vc" class="btn btn-secondary">تخطي وتشغيل</a>
            </div>
            <div id="loader-container">
                <div class="loader" id="loader"></div>
                <p id="loader-text" style="display:none; margin-top:10px; font-size:14px; color:#3b82f6;">جاري تثبيت الحزمة... يرجى عدم إغلاق النافذة</p>
            </div>
            </div>
            <script>
                function showLoading() {
                    document.getElementById('actions').style.display = 'none';
                    document.getElementById('loader').style.display = 'block';
                    document.getElementById('loader-text').style.display = 'block';
                }
            </script>
            </body></html>
        `));
    }

    mainWindow.webContents.on('will-navigate', async (event, url) => {
        if (url.startsWith('app://install-vc')) {
            event.preventDefault();
            try {
                // البحث عن الملف المضمّن أولاً (للتشغيل Offline)
                let redistPath = findBundledVcRedist();

                if (redistPath) {
                    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                    // الملف المضمّن موجود — لا يحتاج الإنترنت
                    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                    logToFile('Using bundled VC Redist installer (offline mode).');
                } else {
                    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                    // الملف غير موجود — تنزيل من الإنترنت
                    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                    logToFile('Bundled VC Redist not found, attempting to download from Microsoft...');
                    const tempDir = app.getPath('temp');
                    redistPath = path.join(tempDir, 'vc_redist.x64.exe');

                    await downloadFile('https://aka.ms/vs/17/release/vc_redist.x64.exe', redistPath);
                }

                logToFile('Installing vc_redist.x64.exe...');
                await installVcRedist(redistPath);

                // تنظيف الملف المؤقت إن تم التنزيل
                if (!findBundledVcRedist() && fs.existsSync(redistPath)) {
                    try { fs.unlinkSync(redistPath); } catch(e) {}
                }

                logToFile('Visual C++ Redistributable installed successfully!');
                startSystemFlow();
            } catch (err) {
                logToFile(`Failed to install Visual C++ Redistributable: ${err.message}`);
                showVcRedistPage(`فشل التثبيت: ${err.message || err}. إذا لم يكن لديك اتصال بالإنترنت، يرجى الاتصال بالدعم الفني.`);
            }
        } else if (url.startsWith('app://skip-vc')) {
            event.preventDefault();
            logToFile('Skipping VC check as requested by the user.');
            startSystemFlow();
        }
    });

    if (!checkVcRedist()) {
        const bundledPath = findBundledVcRedist();
        if (bundledPath) {
            // تثبيت تلقائي صامت بدون تدخل المستخدم
            logToFile('VC Redist not found. Auto-installing from bundled file...');
            mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`
                <html dir="rtl"><head><meta charset="utf-8">
                <style>body{font-family:Arial;background:#0f172a;color:white;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}
                .loader{border:4px solid #334155;border-top:4px solid #3b82f6;border-radius:50%;width:40px;height:40px;animation:spin 1s linear infinite;margin:0 auto 20px;}
                @keyframes spin{0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}
                .text{font-size:20px;color:#94a3b8;}.sub{font-size:14px;color:#64748b;margin-top:10px;}</style>
                </head><body><div style="text-align:center;">
                <div class="loader"></div>
                <div class="text">جاري تجهيز النظام للتشغيل الأول...</div>
                <div class="sub">يتم تثبيت المكونات الأساسية تلقائياً</div>
                </div></body></html>
            `));

            installVcRedist(bundledPath).then(() => {
                logToFile('VC Redist auto-installed successfully!');
                startSystemFlow();
            }).catch((err) => {
                logToFile(`VC Redist auto-install failed: ${err.message}`);
                // في حالة فشل التثبيت التلقائي، عرض الصفحة اليدوية
                showVcRedistPage(`فشل التثبيت التلقائي: ${err.message}. يرجى الضغط على زر التثبيت للمحاولة مرة أخرى.`);
            });
        } else {
            // الملف المدمج غير موجود — عرض الصفحة اليدوية
            showVcRedistPage();
        }
    } else {
        startSystemFlow();
    }

    // تنظيف عند إغلاق النافذة
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// البحث عن منفذ متاح قبل بدء التشغيل
app.whenReady().then(() => {
    findAvailablePort(8123, (port) => {
        if (port === null) {
            logToFile('No available port found (8123-8135).');
            const { dialog } = require('electron');
            dialog.showErrorBox('فشل تشغيل السيرفر', 'جميع المنافذ 8123-8135 مشغولة. يرجى إغلاق بعض البرامج.');
            app.quit();
            return;
        }
        selectedPort = port;
        logToFile(`Selected port: ${selectedPort}`);
        createWindow();
    });
});

app.on('window-all-closed', () => {
    // إيقاف خادم PHP
    if (phpServer) {
        phpServer.kill('SIGTERM');
        phpServer = null;
    }

    // إيقاف الـ backup التلقائي
    if (global.autoBackupInterval) {
        clearInterval(global.autoBackupInterval);
        global.autoBackupInterval = null;
    }

    // إيقاف أي عمليات PHP عالقة — فقط العملية التابعة لهذا التطبيق
    if (phpServer && phpServer.pid) {
        try {
            process.kill(phpServer.pid);
        } catch(e) {
            logToFile(`Failed to kill PHP server process: ${e.message}`);
        }
    } else {
        try {
            execSync('taskkill /f /fi "IMAGENAME eq php.exe" /fi "WINDOWTITLE eq Laravel"', { timeout: 3000 });
        } catch(e) {}
    }

    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (mainWindow === null) {
        createWindow();
    }
});
