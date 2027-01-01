<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SetupQueueDatabase extends Command
{
    protected $signature = 'app:setup-queue';
    protected $description = 'Create queue database and tables';

    public function handle()
    {
        $queueDbPath = database_path('queue.sqlite');
        $queueDbDir = dirname($queueDbPath);

        if (!is_dir($queueDbDir)) {
            mkdir($queueDbDir, 0755, true);
        }

        if (!file_exists($queueDbPath)) {
            touch($queueDbPath);
            $this->info('Created queue.sqlite');
        }

        DB::connection('sqlite-queue')->statement('PRAGMA journal_mode=WAL;');
        DB::connection('sqlite-queue')->statement('PRAGMA busy_timeout=5000;');

        $hasJobs = DB::connection('sqlite-queue')->select(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='jobs'"
        );

        if (empty($hasJobs)) {
            DB::connection('sqlite-queue')->statement('
                CREATE TABLE jobs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    queue TEXT NOT NULL,
                    payload TEXT NOT NULL,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    reserved_at INTEGER,
                    available_at INTEGER NOT NULL,
                    created_at INTEGER NOT NULL
                )
            ');
            DB::connection('sqlite-queue')->statement('CREATE INDEX idx_jobs_queue ON jobs (queue)');
            $this->info('Created jobs table');
        }

        $hasBatches = DB::connection('sqlite-queue')->select(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='job_batches'"
        );

        if (empty($hasBatches)) {
            DB::connection('sqlite-queue')->statement('
                CREATE TABLE job_batches (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    total_jobs INTEGER NOT NULL DEFAULT 0,
                    pending_jobs INTEGER NOT NULL DEFAULT 0,
                    failed_jobs INTEGER NOT NULL DEFAULT 0,
                    failed_job_ids TEXT NOT NULL,
                    options TEXT,
                    cancelled_at INTEGER,
                    created_at INTEGER NOT NULL,
                    finished_at INTEGER
                )
            ');
            $this->info('Created job_batches table');
        }

        $hasFailed = DB::connection('sqlite-queue')->select(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='failed_jobs'"
        );

        if (empty($hasFailed)) {
            DB::connection('sqlite-queue')->statement('
                CREATE TABLE failed_jobs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    uuid TEXT NOT NULL UNIQUE,
                    connection TEXT NOT NULL,
                    queue TEXT NOT NULL,
                    payload TEXT NOT NULL,
                    exception TEXT NOT NULL,
                    failed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            ');
            $this->info('Created failed_jobs table');
        }

        DB::connection('sqlite')->statement('PRAGMA journal_mode=WAL;');
        DB::connection('sqlite')->statement('PRAGMA busy_timeout=5000;');

        $this->info('Queue database ready.');
        return Command::SUCCESS;
    }
}
