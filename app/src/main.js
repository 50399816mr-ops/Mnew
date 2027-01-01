// @ts-check
// نقطة دخول الواجهة (renderer): تحميل الوحدات بترتيب تنفيذها الأصلي نفسه
// قبل التقسيم — النواة، ثم مسح ×، ثم قفل التوريد، ثم الملف المشترك
// (يستورد الدمج وrepository)، ثم شاشات السندات. وحدات ES مؤجلة التنفيذ
// بطبيعتها فتعمل بعد تحليل الصفحة وقبل DOMContentLoaded كما كانت الكتل
// الأصلية في آخر الصفحة.
import './core.bundle.js';
import './shared/clear-x.js';
import './features/suppliers/supply-lock.js';
import './data/shared-file.js';
import './features/documents/documents-ui.js';
