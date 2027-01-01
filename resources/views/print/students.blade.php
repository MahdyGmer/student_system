<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>كشف أسماء الطلاب - {{ $settings['school_name'] ?? 'مؤسسة بشائر الخير التعليمية الخاصة' }}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&family=Tajawal:wght@400;500;700;900&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
            --brown: #1e3a8a;
            --brown-light: #0ea5e9;
            --brown-ultra-light: #f0f9ff;
            --navy: #1e3a5f;
            --emerald: #059669;
            --red: #dc2626;
            --amber: #d97706;
            --slate: #475569;
            --border: #e2e8f0;
        }

        body {
            font-family: 'Tajawal', 'Cairo', sans-serif;
            background: #f1f5f9;
            color: #1e293b;
            direction: rtl;
            min-height: 100vh;
        }

        /* ===== FLOATING ACTION BAR ===== */
        .actions-bar {
            position: fixed;
            bottom: 30px;
            left: 50%;
            transform: translateX(-50%);
            display: flex;
            gap: 12px;
            z-index: 1000;
            background: white;
            padding: 12px 20px;
            border-radius: 50px;
            box-shadow: 0 8px 40px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05);
        }

        .btn {
            padding: 10px 24px;
            border-radius: 30px;
            font-weight: 800;
            font-size: 10pt;
            cursor: pointer;
            border: none;
            font-family: 'Cairo', sans-serif;
            transition: all 0.2s;
            display: flex;
            align-items: center;
            gap: 6px;
        }

        .btn-print {
            background: linear-gradient(135deg, var(--brown), #8B5A2B);
            color: white;
            box-shadow: 0 4px 15px rgba(91,57,33,0.35);
        }

        .btn-print:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(91,57,33,0.45); }

        .btn-close {
            background: #f1f5f9;
            color: var(--slate);
        }

        .btn-close:hover { background: #e2e8f0; }

        /* ===== REPORT PAGE ===== */
        .report-page {
            max-width: 1100px;
            margin: 30px auto 120px;
            background: white;
            border-radius: 20px;
            overflow: hidden;
            box-shadow: 0 4px 30px rgba(0,0,0,0.08);
        }

        /* ===== HEADER ===== */
        .report-header {
            background: linear-gradient(135deg, var(--brown) 0%, #8B5A2B 60%, var(--brown-light) 100%);
            padding: 36px 40px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            position: relative;
            overflow: hidden;
        }

        .report-header::before {
            content: '';
            position: absolute;
            top: -40px; left: -40px;
            width: 200px; height: 200px;
            border-radius: 50%;
            background: rgba(255,255,255,0.05);
        }

        .report-header::after {
            content: '';
            position: absolute;
            bottom: -60px; right: 100px;
            width: 250px; height: 250px;
            border-radius: 50%;
            background: rgba(255,255,255,0.04);
        }

        .school-brand { position: relative; z-index: 1; }

        .school-brand h1 {
            font-family: 'Cairo', sans-serif;
            font-size: 16pt;
            font-weight: 900;
            color: white;
            margin-bottom: 6px;
            text-shadow: 0 2px 8px rgba(0,0,0,0.2);
        }

        .school-brand p {
            font-size: 8.5pt;
            color: rgba(255,255,255,0.75);
            font-weight: 600;
        }

        .report-meta { text-align: left; position: relative; z-index: 1; }

        .report-meta .report-name {
            font-size: 13pt;
            font-weight: 900;
            color: var(--brown-light);
            font-family: 'Cairo', sans-serif;
            margin-bottom: 6px;
        }

        .report-meta .report-date {
            font-size: 8.5pt;
            color: rgba(255,255,255,0.65);
            font-weight: 600;
        }

        .report-badge {
            background: rgba(255,255,255,0.15);
            border: 1px solid rgba(255,255,255,0.25);
            border-radius: 30px;
            padding: 4px 12px;
            font-size: 8pt;
            font-weight: 700;
            color: rgba(255,255,255,0.9);
            margin-top: 8px;
            display: inline-block;
            backdrop-filter: blur(4px);
        }

        /* ===== FILTER BANNER ===== */
        .filters-banner {
            background: var(--brown-ultra-light);
            border-bottom: 1px solid #ede8e1;
            padding: 10px 40px;
            display: flex;
            flex-wrap: wrap;
            gap: 20px;
            align-items: center;
        }

        .filter-chip {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 8.5pt;
            font-weight: 600;
            color: var(--slate);
        }

        .filter-chip .chip-label {
            color: #94a3b8;
        }

        .filter-chip .chip-value {
            color: var(--brown);
            font-weight: 800;
            background: white;
            border: 1px solid #ede8e1;
            border-radius: 8px;
            padding: 2px 10px;
        }

        /* ===== STATS ROW ===== */
        .stats-row {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 0;
            border-bottom: 1px solid var(--border);
        }

        .stat-item {
            padding: 16px 24px;
            border-left: 1px solid var(--border);
            position: relative;
        }

        .stat-item:last-child { border-left: none; }

        .stat-item::before {
            content: '';
            position: absolute;
            top: 0; right: 0;
            width: 4px;
            height: 100%;
            border-radius: 0 4px 4px 0;
        }

        .stat-item.s-brown::before { background: var(--brown); }
        .stat-item.s-gold::before  { background: var(--brown-light); }
        .stat-item.s-green::before { background: var(--emerald); }
        .stat-item.s-red::before   { background: var(--red); }

        .stat-label {
            font-size: 7.5pt;
            font-weight: 700;
            color: #94a3b8;
            margin-bottom: 4px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        .stat-value {
            font-size: 13pt;
            font-weight: 900;
            font-family: 'Cairo', sans-serif;
            color: #1e293b;
            line-height: 1;
        }

        .stat-value small {
            font-size: 8.5pt;
            font-weight: 700;
            color: #94a3b8;
            margin-right: 4px;
        }

        .stat-item.s-green .stat-value { color: var(--emerald); }
        .stat-item.s-red .stat-value { color: var(--red); }

        /* ===== TABLE ===== */
        .table-wrapper { padding: 0; }

        table {
            width: 100%;
            border-collapse: collapse;
        }

        thead tr {
            background: #f8fafc;
            border-bottom: 2px solid var(--border);
        }

        th {
            padding: 10px 12px;
            font-size: 7.5pt;
            font-weight: 800;
            color: #94a3b8;
            text-align: right;
            text-transform: uppercase;
            letter-spacing: 0.8px;
            white-space: nowrap;
        }

        tbody tr {
            border-bottom: 1px solid #f1f5f9;
            transition: background 0.15s;
        }

        tbody tr:hover { background: var(--brown-ultra-light); }

        tbody tr:last-child { border-bottom: none; }

        td {
            padding: 9px 12px;
            font-size: 8pt;
            color: #334155;
            vertical-align: middle;
        }

        .cell-number {
            font-family: 'Cairo', monospace;
            font-weight: 700;
            color: var(--brown);
            letter-spacing: 0.5px;
        }

        .cell-name {
            font-weight: 800;
            color: #1e293b;
            font-size: 8.5pt;
        }

        .cell-class {
            display: inline-flex;
            align-items: center;
            background: #eff6ff;
            color: #1d4ed8;
            border-radius: 6px;
            padding: 2px 8px;
            font-size: 7.5pt;
            font-weight: 800;
        }

        .badge {
            display: inline-flex;
            align-items: center;
            padding: 2px 8px;
            border-radius: 20px;
            font-size: 7.5pt;
            font-weight: 800;
            white-space: nowrap;
        }

        .badge-success { background: #d1fae5; color: #065f46; }
        .badge-warning { background: #fef3c7; color: #92400e; }
        .badge-danger  { background: #fee2e2; color: #991b1b; }
        .badge-neutral { background: #f1f5f9; color: #64748b; }

        .amount-cell { 
            font-family: 'Cairo', monospace; 
            font-weight: 800;
            font-size: 8.5pt;
        }

        .amount-cell.paid   { color: var(--emerald); }
        .amount-cell.owed   { color: var(--red); }
        .amount-cell.normal { color: #1e293b; }

        .currency-suffix {
            font-size: 7pt;
            color: #94a3b8;
            font-weight: 600;
            margin-right: 2px;
        }

        /* ===== FOOTER ===== */
        .report-footer {
            padding: 28px 40px;
            border-top: 2px dashed var(--border);
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            background: #fafafa;
        }

        .sig-block {
            text-align: center;
        }

        .sig-line {
            width: 180px;
            border-top: 1.5px dashed #94a3b8;
            padding-top: 8px;
            margin-top: 35px;
            font-size: 9pt;
            font-weight: 700;
            color: #64748b;
        }

        .powered-by {
            font-size: 8pt;
            color: #cbd5e1;
            font-weight: 600;
        }

        /* ===== PRINT STYLES ===== */
        @media print {
            @page { size: A4; margin: 12mm 10mm; }

            body { background: white; }

            .actions-bar { display: none !important; }

            .report-page {
                margin: 0;
                border-radius: 0;
                box-shadow: none;
                max-width: 100%;
            }

            .report-header {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            thead tr {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            tbody tr { page-break-inside: avoid; }

            .badge {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            .cell-class {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
        }
    </style>
</head>
<body>

    <!-- Floating Actions -->
    <div class="actions-bar no-print">
        <button class="btn btn-close" onclick="window.close()">
            ✕ إغلاق
        </button>
        <button class="btn btn-print" onclick="window.print()">
            🖨 طباعة / حفظ PDF
        </button>
    </div>

    <div class="report-page">

        <!-- Header -->
        <div class="report-header">
            <div class="school-brand">
                <h1>{{ $settings['school_name'] ?? 'مؤسسة بشائر الخير التعليمية الخاصة' }}</h1>
                <p>{{ $settings['school_address'] ?? 'نظام إدارة شؤون الطلاب والأكاديميات' }}</p>
            </div>
            <div class="report-meta">
                <div class="report-name">كشف أسماء الطلاب والرسوم</div>
                <div class="report-date">تاريخ الإصدار: {{ date('d / m / Y') }}</div>
                <div class="report-badge">{{ $classroomName }}</div>
            </div>
        </div>

        <!-- Filters Banner -->
        <div class="filters-banner">
            <div class="filter-chip">
                <span class="chip-label">المستوى:</span>
                <span class="chip-value">{{ $classroomName }}</span>
            </div>
            <div class="filter-chip">
                <span class="chip-label">الجنس:</span>
                <span class="chip-value">{{ $filters['gender'] }}</span>
            </div>
            <div class="filter-chip">
                <span class="chip-label">الحالة:</span>
                <span class="chip-value">{{ $filters['is_active'] }}</span>
            </div>
            @if(!empty($filters['search']))
            <div class="filter-chip">
                <span class="chip-label">بحث:</span>
                <span class="chip-value">"{{ $filters['search'] }}"</span>
            </div>
            @endif
        </div>

        <!-- Stats Row -->
        <div class="stats-row">
            <div class="stat-item s-brown">
                <div class="stat-label">إجمالي الطلاب</div>
                <div class="stat-value">{{ $totalStudents }} <small>طالب</small></div>
            </div>
            <div class="stat-item s-gold">
                <div class="stat-label">الرسوم المطلوبة</div>
                <div class="stat-value">{{ number_format($totalExpected) }} <small>ج.س</small></div>
            </div>
            <div class="stat-item s-green">
                <div class="stat-label">المبالغ المسددة</div>
                <div class="stat-value">{{ number_format($totalPaid) }} <small>ج.س</small></div>
            </div>
            <div class="stat-item s-red">
                <div class="stat-label">المديونيات المتبقية</div>
                <div class="stat-value">{{ number_format($totalBalance) }} <small>ج.س</small></div>
            </div>
        </div>

        <!-- Table -->
        <div class="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>رقم القيد</th>
                        <th>اسم الطالب</th>
                        <th>الصف الدراسي</th>
                        <th>الجنس</th>
                        <th>الهاتف</th>
                        <th style="text-align:center">الرسوم</th>
                        <th style="text-align:center">المسدد</th>
                        <th style="text-align:center">الرصيد</th>
                        <th style="text-align:center">الحالة</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($students as $i => $student)
                    <tr>
                        <td style="color:#94a3b8; font-size:8.5pt; font-weight:700; width:36px">{{ $i + 1 }}</td>
                        <td><span class="cell-number">{{ $student->admission_number }}</span></td>
                        <td><span class="cell-name">{{ $student->full_name }}</span></td>
                        <td><span class="cell-class">{{ $student->classroom?->name ?? '—' }}</span></td>
                        <td style="font-weight:600; color:#64748b">{{ $student->gender === 'male' ? 'ذكر' : 'أنثى' }}</td>
                        <td style="font-family:monospace; color:#64748b; font-size:9pt">{{ $student->phone_number ?? '—' }}</td>
                        <td style="text-align:center">
                            <span class="amount-cell normal">{{ number_format($student->total_fees) }}</span>
                            <span class="currency-suffix">ج.س</span>
                        </td>
                        <td style="text-align:center">
                            <span class="amount-cell paid">{{ number_format($student->total_paid) }}</span>
                            <span class="currency-suffix">ج.س</span>
                        </td>
                        <td style="text-align:center">
                            <span class="amount-cell {{ $student->balance > 0 ? 'owed' : 'normal' }}">{{ number_format($student->balance) }}</span>
                            <span class="currency-suffix">ج.س</span>
                        </td>
                        <td style="text-align:center">
                            @if($student->total_fees > 0)
                                @if($student->balance <= 0)
                                    <span class="badge badge-success">✓ خالص</span>
                                @elseif($student->total_paid > 0)
                                    <span class="badge badge-warning">جزئي</span>
                                @else
                                    <span class="badge badge-danger">مستحق</span>
                                @endif
                            @else
                                <span class="badge badge-neutral">—</span>
                            @endif
                        </td>
                    </tr>
                    @endforeach
                </tbody>
            </table>
        </div>

        <!-- Footer -->
        <div class="report-footer">
            <div class="sig-block">
                <div class="sig-line">المسؤول المختص</div>
            </div>
            <div class="powered-by">
                أُصدر بواسطة نظام إدارة المدرسة · {{ date('Y') }}
            </div>
            <div class="sig-block">
                <div class="sig-line">ختم واعتماد المدرسة</div>
            </div>
        </div>

    </div>

    <script>
        window.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => { window.print(); }, 700);
        });
        window.onafterprint = function() { window.close(); };
    </script>
</body>
</html>
