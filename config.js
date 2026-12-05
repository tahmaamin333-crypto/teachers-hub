// عدّل الروابط هنا فقط.
window.SITE = {
  name: "بوابة إدارة العياط التعليمية",
  owner: "أمين سيد",
  phone: "01111201009",
  whatsapp: "https://wa.me/201111201009",
  // رابط تطبيق تسجيل الزوار (Apps Script) ومعرّف عميل جوجل - يُضافان بعد الإعداد
  // رابط تطبيق الدورات والحجز (Apps Script منفصل عن تطبيق الزوار)
  coursesEndpoint: "https://script.google.com/macros/s/AKfycbxCQKNHJq2cewA0rfFRJTrMMR9Y65Ra65DkYb8_uKqLAcbDRsORe_qeX43b-aiiqOc/exec",
  visitorsEndpoint: "https://script.google.com/macros/s/AKfycbwRR8-XRQgHnAsUb1vlLPW_Pj9qr7GoD_M-2WFpXbbZyITaouZ_ARN4O_XB3A28Q49LzA/exec",
  googleClientId: "159916538145-jcf5lklt4n2v3g1kqk7r5lmkofrpli4m.apps.googleusercontent.com",
  // روابط صفحات الإدارة على فيسبوك (تظهر في قسم العلاقات العامة)
  facebook: [
    // {n: "صفحة إدارة العياط التعليمية", url: "https://www.facebook.com/..."}
  ],
  forms: {
parent_message: "https://docs.google.com/forms/d/e/1FAIpQLScze60o3ktknuDbVuW9Tmblgyt0_92vzNQiRPOJSjFliQ178g/viewform",
    visit_log: "https://docs.google.com/forms/d/e/1FAIpQLSdJDEBj5jrwIvgpg1waEYNQDvD4tL8jHKzsppqy1hBHTXHlHw/viewform",
    finance_visit: "https://docs.google.com/forms/d/e/1FAIpQLSdtDb9L6FHlTaaOyPecjlzyE3qB8osutUb_hcB_rrHD5pdgJw/viewform",
    student_follow: "https://docs.google.com/forms/d/e/1FAIpQLSdaiRt5FObl_1vM7u8Cj1rXXA6C3kP440RZh3QGR9d-vpOU_g/viewform",
    teacher_upload: "https://docs.google.com/forms/d/e/1FAIpQLSfNRuxdMwPBH-BY8CSQPc1MmrxbLGkFUbA5L-75-C9Tog1Q-A/viewform",
    activity: "https://docs.google.com/forms/d/e/1FAIpQLSeTDH9b2WOwSwDT5yv4YpwqKdwD_f362kRAC2nnungnEAnCiQ/viewform",
    question: "https://docs.google.com/forms/d/e/1FAIpQLSdd3m73NEL4OlXzcdDvmKfnLzilZbCteW24DUFXcYGS4lVx6g/viewform",
    data_request: "https://docs.google.com/forms/d/e/1FAIpQLSdlCuhiZd7tKkHAnE-T7yynMKrxMX84fPn6QgKITc6Qymu4gA/viewform",
    school_reply: "https://docs.google.com/forms/d/e/1FAIpQLSen955aIw549a-8ihbGU3asNUlbXbFT-qY31Rw85BQZklJo6A/viewform",
    pay_question: "https://docs.google.com/forms/d/e/1FAIpQLScITQ94vtqm1iamhmW8f6sYaQ4pq1LLsycls70Ur0vLn_YfsQ/viewform",
    hourly_check: "https://docs.google.com/forms/d/e/1FAIpQLSca8DZVAhcoLa8uSwIRnD2_wEaetyLHHE18U2bZesSu94QRlA/viewform"
  },
  events: [],   // مثال: {date:"2027-01-15", title:"بداية امتحانات الفصل الأول", kind:"امتحانات"} - تُضاف بعد اعتماد الإدارة
  library: [],  // مثال: {t:"نموذج طلب إجازة", url:"رابط الملف"} - تُضاف بعد اعتماد الإدارة
  gov: [
    {t:"موقع وزارة التربية والتعليم", d:"الموقع الرسمي للوزارة", url:"https://moe.gov.eg/ar/"},
    {t:"روابط الوزارة الهامة", d:"المنصات التعليمية وروابط الخدمات", url:"https://moe.gov.eg/ar/important-links/"},
    {t:"مركز معلومات الوزارة", d:"البوابة الإلكترونية للوزارة", url:"https://emis.gov.eg/"},
    {t:"نتائج الامتحانات (بيانات التلميذ)", d:"الاستعلام عن النتيجة من الموقع الرسمي فقط", url:"https://student.emis.gov.eg/exresults/"},
    {t:"مديرية التربية والتعليم بالجيزة", d:"موقع المديرية", url:"https://www.gizaedu.net/"}
  ],
  faq: [
    {q:"إزاي أقدم شكوى؟", a:"من الصفحة الرئيسية اختر «تقديم شكوى»، اختر المدرسة والقسم واكتب الرسالة. هتاخد رقم متابعة."},
    {q:"إزاي أعرف شكواي وصلت فين؟", a:"افتح «متابعة شكوى» واكتب الرقم. بتشوف حالة الشكوى فقط: تم الاستلام أو قيد المراجعة أو تم الرد."},
    {q:"هل أرفع صورة بطاقتي أو بطاقة طالب؟", a:"لا. لا ترفع صور بطاقات الرقم القومي ولا بيانات شخصية. المسموح للمعلمين: مذكرات وملفات PDF وWord وصور."},
    {q:"فين أشوف نتيجة الطالب؟", a:"النتائج تُعرض في موقع الوزارة الرسمي فقط، وتجد الرابط في «روابط خدمات الوزارة»."},
    {q:"إيه الأوراق المطلوبة للنقل؟", a:"الأوراق تختلف حسب الحالة. ستُضاف قائمة معتمدة من الإدارة هنا، وإلى ذلك الحين اسأل المدرسة أو راسلنا على واتساب 01111201009."}
  ],
  payDates: [
    {item:"المرتبات الشهرية",when:"يُحدّث من قسم الصرف"},
    {item:"الحوافز",when:"يُحدّث من قسم الصرف"},
    {item:"مستحقات أجر الحصة",when:"يُحدّث من قسم الصرف"}
  ]
};
