type Item=[string,string,string];
const tips:Item[]=[
 ['DriverHome','راجع رقم الحافلة والمسار والفترة قبل بدء الرحلة. يتطلب البدء تعيين الحافلة والمسار والسماح بالموقع.','Check the bus, route and period. Starting requires an assignment and location access.'],
 ['TeacherHome','راجع الخط والوقت، ثم افتح قائمة الطلاب لمتابعة الحضور. استخدم التقرير لمراجعة اليوم.','Check route and times. Open Students for attendance and review the daily report.'],
 ['ParentHome','اختر بطاقة ابنك لمتابعة رحلته. افتح الطلبات لتسجيل الغياب أو الاستغناء عن الحافلة.','Select your child to track the trip. Use requests to report absence or opt out of transport.'],
 ['AdminHome|Dashboard','راجع أعداد الطلاب والحافلات. افتح بطاقات الإدارة لإعداد المسارات والطاقم ثم راجع التقارير.','Review student and bus totals. Open management cards to configure staff and routes, then check reports.'],
 ['Map|StudentTrack','راجع الرحلة ووقت آخر تحديث قبل الاعتماد على موقع الحافلة. استخدم أدوات الخريطة عند التوقف بأمان.','Check the active trip and last update before relying on the bus position. Use controls only when safely stopped.'],
 ['Notification|AlertsCenter','راجع آخر التنبيهات وتاريخ كل إشعار. استخدم البحث أو التصفية عند توفرهما لتضييق النتائج.','Review recent alerts and timestamps. Use available search or filters to narrow results.'],
 ['Students','ابحث عن الطالب بالاسم. راجع الخط والفترة وحالة الطالب قبل تغيير أي بيانات.','Find a student by name. Verify route, period and status before making changes.'],
 ['Integration','طابق المدرسة ومعرّفات السجلات قبل المزامنة. راجع نتيجة آخر عملية قبل تكرارها.','Verify school and record identifiers before syncing. Review the previous result before retrying.'],
 ['Settings','اختر اللغة والمظهر المناسبين وراجع خيارات الإشعارات المتاحة لحسابك.','Choose language and theme and check notification options for your account.'],
 ['Incidents','راجع وقت البلاغ والحافلة المرتبطة به. سجّل التفاصيل بعد التوقف بأمان.','Check the time and vehicle. Record incident details when safely stopped.'],
 ['Requests','حدّد الطالب ونوع الطلب والفترة ثم راجع حالة الموافقة قبل إنشاء طلب آخر.','Select the child, request type and dates. Check approval status before creating another request.'],
 ['DailyInstructions','تحقّق من الطالب وتاريخ التعليمات قبل إرسال ملاحظات اليوم.','Verify child and date before sending instructions for the day.'],
 ['Report','حدّد الفترة وراجع النتائج حسب المسار قبل مشاركة أي تقرير.','Set the period and check route results before sharing a report.'],
 ['AcademicYears|GradesSections','تحقق من السنة الدراسية النشطة قبل ربط الصفوف والشعب.','Check the active school year before assigning grades and sections.'],
 ['Attendance|Trips','حدّد تاريخ الجولة والفترة وراجع حالات الركوب والتسليم والغياب.','Select the day and period and check boarding, delivery and absence.'],
 ['Broadcasts','راجع المستلمين ومحتوى التعميم قبل الإرسال.','Verify recipients and the announcement before sending.'],
 ['Buses|Drivers|Routes','راجع توافق السائق مع الحافلة وسعتها وتوقيت المسار قبل الإسناد.','Check driver, vehicle, capacity and route times before assignment.'],
 ['Parents|Teachers','ابحث عن الحساب أولاً لتفادي التكرار وتحقق من ارتباطه بالمدرسة والطلاب.','Search first to avoid duplicates. Verify the school and linked students.'],
 ['Support','اشرح المشكلة ووقت حدوثها دون تضمين كلمات المرور أو بيانات الطلاب.','Include the issue and time without passwords or student details.'],
 ['Subscription','راجع تاريخ الانتهاء والميزات المفعلة وحدود الباقة.','Check expiry date, enabled features and plan limits.'],
 ['Import','طابق أعمدة الملف مع الحقول وراجع الأخطاء قبل تأكيد الاستيراد.','Match columns to fields and review errors before importing.']
];
export function steps(screen:string,ar:boolean){
 const tip=tips.find(([pattern])=>new RegExp(pattern).test(screen));
 const items=[{key:screen,text:tip?.[ar?1:2]??(ar?'راجع تفاصيل الصفحة وخيارات حسابك.':'Review page details and available actions.')}];
 const add=(key:string,a:string,b:string)=>items.push({key,text:ar?a:b});
 if(screen==='DriverHome')add('start','اضغط بدء الرحلة بعد التأكد من التعيين. لا تستخدم الهاتف أثناء القيادة.','Start only after confirming the assignment. Never use your phone while driving.');
 if(/Home$/.test(screen)){
 const role=screen.replace(/Home$/,'');
 add(role==='Parent'?'StudentTrack':role==='Admin'?'AdminFleetMap':role+'Map','افتح الخريطة لمراجعة موقع الحافلة أثناء الرحلة.','Open the map to check bus position during a trip.');
 if(/Teacher|Driver/.test(role))add(role+'Students','راجع قائمة الطلاب وحالاتهم للفترة الحالية.','Review students and current trip status.');
 add(role+'Notifications','هنا تجد إشعارات الرحلة وآخر المستجدات.','Check trip alerts and recent updates here.');
 add(role==='Admin'?'AdminSchoolSettings':role+'Settings','افتح الإعدادات لمراجعة خيارات الحساب.','Open settings to review account options.');
 }
 if(screen==='AdminHome'){
 add('modules','مرّر إلى إدارة المدرسة واكتب اسم الشاشة في البحث لتصفية البطاقات.','Scroll to school administration and search for a module.');
 add('fleet','من الأسطول اضبط معدل الباص وسعر اللتر أولاً. راجع تغطية الجولة قبل اعتماد المسافة.','In Fleet, set bus consumption and price before approving mileage.');
 add('fleet','من مجموعات الجولات اختر المسار والفترة، ثم أضف المجموعات وحدد طلاب كل جولة وتسلسل التنفيذ.','Choose route and period in Trip groups. Add groups, assign students and order runs.');
 add('fleet','من بلاغات أولياء الأمور حدّد أنواع البلاغات المسموحة. إعدادات الحساب تتحكم بتنبيهاتك أنت فقط.','Set incident categories under Parent alerts. Personal notification settings affect you only.');
 add('module-students','اضغط الطلاب لمراجعة السنة الحالية والارتباط بالمسار وولي الأمر.','Use Students to review the year, route and parent links.');
 }
 if(screen==='DriverHome')add('fleet','من الأسطول اختر الصيانة أو الباص البديل حسب خدمات المدرسة. إرسال الطلب لا يغيّر الباص المكلّف تلقائيًا.','If enabled, request maintenance or a replacement under Fleet. Requests do not change your assignment.');
 if(/Map|StudentTrack/.test(screen))add(screen,'خريطة المشرف وولي الأمر تنتظر الجولة النشطة. لا تعتمد على موقع قديم عند انقطاع التتبّع.','Family and supervisor maps wait for an active trip. Do not rely on old positions.');
 if(/Settings$/.test(screen))add(screen,'كتم الكل يوقف التنبيهات الشخصية. راجع إذن الإشعارات في إعدادات الهاتف أيضًا.','Mute all silences personal notifications. Also check your phone permissions.');
 if(/Students|Notifications/.test(screen))add(screen,'امسح عبارة البحث وألغِ الفلاتر لإعادة عرض القائمة المتاحة لحسابك.','Clear search and filters to restore all accessible entries.');
 if(screen==='DriverStudents')add('history46','اختر تاريخ البداية والنهاية ثم اعرض الحركات. يعرض السجل الاستلام والتوصيل كلًّا بوقته، ويمكنك اختيار طالب وتصدير النتائج.','Select dates to see boarding and delivery times. Choose a student and export the filtered events.');
 return items;
}
