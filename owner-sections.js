// Each destination is relative to the current language folder.
const workshopPage = 'ledger-project-f1443771-2a4d-4c2e-b90d-3523df106c9a'
const ownerSections = [
  ['لوحة المتابعة','Dashboard',[
    ['owner-dashboard','لوحة المالك','Owner dashboard'],
    ['ledger-dashboard','متابعة التشغيل والتسليم','Operations & delivery'],
    ['administration#approvals','الموافقات المطلوبة','Pending approvals'],
    ['overview','نظرة عامة','Overview']
  ]],
  ['المبيعات والعملاء','Sales & CRM',[
    ['selling','المبيعات وعروض الأسعار','Sales & quotations'],
    ['selling#sales-orders','أوامر البيع','Sales orders'],
    ['selling#so-101','توريد لوحين جاهزين','Ready panel order','SO-101'],
    ['customers','دليل العملاء','Customer directory'],
    ['ledger-customers','حسابات العملاء والضمان','Customer accounts & warranty'],
    ['ledger-bookings','حجوزات العملاء','Bookings'],
    ['ledger-selling','دفتر البيع','Sales register']
  ]],
  ['المشاريع','Projects',[
    ['projects','قائمة المشاريع','Project list'],
    ['ledger-projects','دفتر المشاريع','Project register'],
    [workshopPage,'مشروع الورشة التجريبي','Demo workshop project'],
    ['ledger-tasks','مهام المشاريع','Project tasks'],
    [workshopPage+'#change-requests','طلبات التغيير','Change requests'],
    ['projects-jotun-account','حساب جوتن','Jotun account']
  ]],
  ['المكتب الفني','Technical office',[
    [workshopPage+'#technical-office','الرسومات والمواصفات','Drawings & specifications'],
    [workshopPage+'#production-handoff','تسليم المشروع للتصنيع','Production handoff'],
    [workshopPage+'#dispatch-0e365694-3563-481c-a43e-2663ea245a9f','إرسالية مشروع الورشة','Workshop dispatch'],
    [workshopPage+'#site-measurements','رفع المقاسات','Site measurements'],
    ['price-list','المنتجات والتكاليف','Products & costing'],
    ['ledger-products','عينات التشطيب والمنتجات','Finish samples & products'],
    ['cost-materials','تكاليف الخامات','Material costs']
  ]],
  ['الإنتاج','Production',[
    ['ledger-factory','خطة الإنتاج','Production plan'],
    ['ledger-factory#work-orders','أوامر التشغيل','Work orders','DEMO-JOB'],
    ['ledger-factory#cut-list','قائمة التقطيع','Cut list'],
    ['ledger-factory#production-stages','مراحل التصنيع','Manufacturing stages']
  ]],
  ['المخزون والمخازن','Inventory & warehouses',[
    ['ledger-warehouse','حركات المخزن','Warehouse movements'],
    ['inventory','المخزون','Inventory'],
    ['ledger-materials','دليل الخامات','Material directory'],
    ['ledger-warehouse#count-demo-po','فرق الجرد','Stock count variance','DEMO-COUNT-01'],
    ['ledger-warehouse#warehouse-reservation','حجز الخامات','Reservations'],
    ['ledger-warehouse#warehouse-offcuts','بواقي القص','Reusable offcuts']
  ]],
  ['المشتريات','Procurement',[
    ['ledger-purchases','طلبات وأوامر الشراء','Requests & orders'],
    ['ledger-purchases#offer-comparison','مقارنة العروض','Compare offers'],
    ['ledger-purchases#partial-delivery','استلام جزئي','Partial delivery','PO-DEMO-104'],
    ['ledger-purchases#supplier-performance','أداء الموردين','Supplier performance'],
    ['suppliers','دليل الموردين','Supplier directory'],
    ['ledger-suppliers','حسابات الموردين','Supplier accounts'],
    ['purchases','سجل المشتريات','Purchase records']
  ]],
  ['المالية والمحاسبة','Finance & accounting',[
    ['treasury','الخزنة','Treasury'],
    ['ledger-treasury','السندات النقدية','Cash vouchers'],
    ['ledger-today','يومية المحاسب','Accountant daybook'],
    ['ledger-office#archived-day','أرشيف اليومية','Daybook archive'],
    ['ledger-dashboard#weekly-cash','التدفقات النقدية الأسبوعية','Weekly cash flow']
  ]],
  ['الموارد البشرية','Human resources',[
    ['team','دليل الفريق','Team directory'],
    ['ledger-staff','التعيين والرواتب','Hiring & payroll'],
    ['ledger-messages','رسائل الفريق','Team messages']
  ]],
  ['مراقبة الجودة','Quality control',[
    ['production','فحص الجودة','Quality inspection'],
    ['production#quality-chair-checklist','قائمة فحص الكراسي','Chair checklist'],
    ['production#quality-shelf-reinspection','إعادة الفحص','Reinspection']
  ]],
  ['النقل والتسليم','Logistics & delivery',[
    ['ledger-dashboard#delivery-dispatch','تنسيق التسليم','Dispatch'],
    ['ledger-dashboard#delivery-loading-readiness','جاهزية التحميل','Loading readiness'],
    ['ledger-dashboard#delivery-installation-report','تقرير التركيب','Installation report']
  ]],
  ['التقارير والتحليلات','Reports & analytics',[
    [workshopPage+'#delivery-margin','ربحية مشروع الورشة','Workshop profitability'],
    ['ledger-statement-sample#collections','تقرير التحصيل','Collections report','DEMO-INV-1042'],
    ['reports-piece-27','تقرير تكلفة وحدة العرض','Display unit cost','PDF'],
    ['price-changes','سجل تغيّر الأسعار','Price history']
  ]],
  ['المساعد والوكلاء','AI assistant & agents',[
    ['ledger-office','مكتب الوكلاء','Agent office'],
    ['ledger-search','بحث السجلات التجريبية','Sample record search']
  ]],
  ['الإعدادات والإدارة','Settings & administration',[
    ['administration','الإدارة والصلاحيات','Access & administration'],
    ['ledger-administration','تغييرات الأسعار','Price changes']
  ]]
]
if (typeof module !== 'undefined') module.exports = ownerSections
