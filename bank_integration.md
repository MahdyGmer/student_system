# خطة عمل ربط النظام البنكي (Bank API Integration Plan)

تصف هذه وثيقة الخطة الفنية والتنفيذية لربط **نظام إدارة المدرسة** بنظام البنك/بوابات الدفع البنكية. تم تصميم هذه الخطة وفق معمارية مرنة (Adapter Pattern) تسمح بالربط مع أكثر من بنك في المستقبل دون تغيير في بنيوية النظام الأساسية.

---

## 1. الأهداف الرئيسية للربط البنكي

1. **الاستقبال الفوري لإشعارات الدفع (Webhooks):** قيد سندات القبض وتحديث أرصدة الطلاب تلقائياً بمجرد سداد ولي الأمر في البنك.
2. **الاستعلام والمطابقة البنكية (Bank Reconciliation):** استعلام النظام عن كشوف الحساب ومطابقتها مع السجلات المدرسية لضمان الدقة المالية.
3. **الاستعلام عن بيانات الطالب من البنك (Student Verification API):** إتاحة endpoint للبنك للاستعلام عن اسم الطالب والرصيد المستحق بمجرد إدخال رقم القيد (`admission_number`).
4. **شاشة إدارة وتطابق المدفوعات للمحاسب:** معالجة العمليات المعلقة أو التائهة وإعادة توجيهها يدوياً عند الحاجة.

---

## 2. المعمارية البرمجية (System Architecture)

سنعتمد معمارية **Driver / Adapter Pattern** في Laravel لتجريد التعامل مع البنوك:

```
[ Bank System / Gateway ] 
         │
         │ (HTTP Webhook / REST Request)
         ▼
[ BankIntegrationController ] 
         │
         ▼
[ BankGatewayManager / Factory ]
         │
    ┌────┴─────────────────────────┐
    ▼                              ▼
[ KuraimiBankAdapter ]    [ GenericBankAdapter ]
    │                              │
    └──────────────┬───────────────┘
                   ▼
       [ BankPaymentService ]
         │ (طابق رقم القيد فقط)
         ├──────────────────────────┐
         ▼ (نجاح المطابقة)          ▼ (فشل المطابقة)
   [ Payment Model ]       [ PendingBankPayment Model ]
   (إنشاء سند قبض)         (حفظ في المعلقة لتنبيه المحاسب)
```

### المكونات البرمجية الرئيسية:
- **`App\Contracts\BankGatewayInterface`**: واجهة برمجية موحدة تحدد الوظائف المطلوبة من أي بنك (مثل: `verifySignature`, `processWebhook`, `queryAccountStatement`, `verifyStudent`).
- **`App\Services\Bank\BankGatewayManager`**: المدير الذي يحدد أي Bank Adapter يخدم الطلب بناءً على الإعدادات أو مصدر الطلب.
- **`App\Services\Bank\BankPaymentService`**: الخدمة المسؤولة عن معالجة الدفعة الواردة، التحقق من عدم التكرار (Idempotency)، ومطابقة الدفعة حصرياً برقم القيد (`admission_number`).

---

## 3. التعديلات على قاعدة البيانات (Database Schema Changes)

### أ. جدول حسابات البنوك `bank_accounts` [جديد]
جدول لإدارة بيانات الربط والمفاتيح الخاصة بكل بنك:
- `id` (Primary Key)
- `bank_name` (اسم البنك - مثلاً: بنك الكريمي، بنك كاك)
- `code` (رمز البنك الفريد)
- `merchant_id` (رقم التاجر/المدرسة لدى البنك)
- `api_key` / `secret_key` (مشفّرة Encrypted)
- `webhook_secret` (رمز التثبت من توقيع الـ Webhook)
- `is_active` (حالة التفعيل)
- `timestamps`

### ب. جدول حركات البنك `bank_transactions` [جديد]
سجل تدقيق كامل لكافة الطلبات والإشعارات الواردة من البنوك:
- `id`
- `bank_account_id` (Foreign Key)
- `transaction_reference` (الرقم المرجعي للعملية في البنك)
- `student_id` (Nullable Foreign Key)
- `amount` (المبلغ)
- `payload` (JSON - كافة البيانات الخام الواردة في الطلب)
- `status` (`success`, `failed`, `pending_verification`)
- `processed_at` (تاريخ ووقت المعالجة)
- `timestamps`

### جـ. جدول المدفوعات البنكية المعلقة `pending_bank_payments` [جديد]
الدفوعات الواردة التي تعذر ربطها تلقائياً (مثلاً: رقم قيد مدخل بشكل خاطئ في البنك):
- `id`
- `bank_transaction_id` (Foreign Key)
- `raw_student_ref` (رقم القيد الوارد من البنك)
- `amount` (المبلغ)
- `payer_name` (اسم الداد إن وجد)
- `notes` (سبب تعليق العملية)
- `status` (`pending`, `resolved`, `rejected`)
- `resolved_by` (Foreign Key to users)
- `resolved_at`
- `timestamps`

### د. تحديث جدول المدفوعات الحالية `payments` [تعديل]
- إضافة حقل `bank_transaction_id` (Nullable Foreign Key) لربط سند القبض المالي بحركة البنك.
- إضافة حقل `payment_channel` (`manual`, `bank_webhook`, `bank_gateway`).

---

## 4. مسارات برمجية الواجهة (API Endpoints Structure)

جميع مسارات API الخاصة بالبنك سيتم تجمعيها تحت مسار محمي ومستقل `/api/v1/bank/`:

| المسار (Endpoint) | النوع | الوصف | الحماية |
|---|---|---|---|
| `POST /api/v1/bank/webhook/{bank_code}` | `POST` | استقبال إشعارات الدفع الفورية من البنك | HMAC Signature + IP Whitelist |
| `GET /api/v1/bank/verify-student` | `GET` | استعلام البنك عن الطالب برقم القيد (`admission_number`) لمعرفة الاسم والرصيد | API Token Authentication |
| `POST /api/v1/bank/reconcile` | `POST` | استيراد ومطابقة كشف الحساب البنكي | Auth Middleware (Admin/Accountant) |
| `GET /api/v1/bank/pending` | `GET` | عرض المدفوعات المعلقة للمحاسب لمعالجتها | Auth Middleware (Admin/Accountant) |
| `POST /api/v1/bank/pending/{id}/resolve` | `POST` | ربط دفعة معلقة بطالب يدوياً عن طريق المحاسب | Auth Middleware (Admin/Accountant) |

---

## 5. منطق العمل والمطابقة (Matching Logic)

1. **الاستلام:** عند وصول طلب `Webhook` من البنك:
   - يتم التثبت أولاً من التوقيع الرقمي (`HMAC-SHA256`) وعنوان IP للمرسل.
   - يتم فحص الرقم المرجعي (`transaction_reference`) لمنع التكرار (Idempotency Guarantee).
2. **المطابقة الحصرية:**
   - يقرأ النظام رقم قيد الطالب (`admission_number`) المرفق بالعملية.
   - يبحث النظام في جدول `students` عن الطالب المطابق لرقم القيد فقط.
3. **في حالة النجاح (Student Found):**
   - يُنشأ سند قبض آلي في جدول `payments` يحتوي على التفاصيل: المبلغ، تاريخ السداد، رقم السند، وحالة الدفع بنكي.
   - يُحفظ السجل في `bank_transactions` بحالة `success`.
   - يتم تحديث كشف حساب الطالب تلقائياً.
4. **في حالة العدم/الفشل (Student Not Found):**
   - تُسجل العملية في جدول `pending_bank_payments`.
   - يُحفظ السجل في `bank_transactions` بحالة `pending_verification`.
   - يرسل النظام تنبيهاً فورياً (In-App Notification) للمحاسب في لوحة التحكم لمراجعتها وتحديد الطالب المناسب.

---

## 6. إجراءات الأمان والحماية (Security Architecture)

1. **توقيع الطلبات (HMAC Signature):** رفض أي طلب لا يحمل التوقيع المعتمد المشفّر بالسر الخاص بالبنك (`Webhook Secret`).
2. **منع إعادة المعالجة (Anti-Replay & Idempotency):** استخدام حظر التكرار عبر `transaction_reference` كقيد فريد (Unique Constraint).
3. **تقييد عناوين IP (IP Whitelisting Middleware):** السماح بالنفاذ لنقاط `Webhook` فقط من نطاق عناوين IP المعتمدة للبنك.
4. **سجل التدقيق الشامل (Comprehensive Audit Trail):** تسجيل نص الطلب والاستجابة الخام (Raw Request/Response Headers and Body) لكل حركة لسهولة المراجعة والحلول الفنية.

---

## 7. واجهات المستخدم للمحاسب (Accountant UI Components)

1. **صفحة إعدادات البنوك (`Finance/BankSettings.tsx`):**
   - إدارة بيانات الربط البنكي (المفاتيح، الرموز، تفعيل/تعطيل الربط).
2. **صفحة المدفوعات المعلقة (`Finance/PendingBankPayments.tsx`):**
   - جدول يعرض الدفعات التي وصلت برقم قيد غير معروف، مع إمكانية البحث واختيار الطالب ثم إقرار الربط.
3. **صفحة المطابقة والتسوية البنكية (`Finance/BankReconciliation.tsx`):**
   - رفع كشف حساب البنك أو استدعائه تلقائياً، ومقارنته بالمقبوضات المسجلة بالنظام ومطابقة الفروقات.

---

## 8. خطة التحقق والاختبار (Verification Plan)

### الاختبارات الآلية (Automated Unit & Integration Tests)
- `tests/Feature/Bank/BankWebhookTest.php`: اختبار استقبال الـ Webhook مع توقيع صحيح وتوقيع مزيف.
- `tests/Feature/Bank/StudentVerificationApiTest.php`: اختبار استعلام البنك برقم قيد صحيح ورقم قيد غير موجود.
- `tests/Unit/Bank/BankPaymentServiceTest.php`: اختبار المطابقة التلقائية، التحقق منIdempotency، وإنشاء سندات المدفوعات المعلقة.

### محاكاة بيئة البنك (Mocking Environment)
- إنشاء أمر Artisan اختصاصي (`php artisan bank:mock-webhook {admission_number} {amount}`) لمحاكاة إرسال دفعات بنكية واختبار استجابة النظام دون الحاجة للسيرفر البنكي الفعلي أثناء التطوير.

---

## 9. خطة التنفيذ الموصى بها (Implementation Roadmap)

1. **المرحلة الأولى:** إنشاء قواعد البيانات والموديلات الواجهات (`Migrations`, `Models`, `BankGatewayInterface`).
2. **المرحلة الثانية:** بناء المحرك والخدمات (`BankGatewayManager`, `BankPaymentService`) واختبارات الوحدة.
3. **المرحلة الثالثة:** بناء نقاط API وتأمينها (`Webhook Controller`, `Student Verification API`, `Security Middleware`).
4. **المرحلة الرابعة:** بناء الواجهات الخاصة بالمحاسب في React/Inertia (`PendingBankPayments`, `BankSettings`).
5. **المرحلة الخامسة:** اختبار الربط النهائي ومحاكاة البنك مع الفريق الفني للبنك.
