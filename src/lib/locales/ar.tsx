import type { AllMessages } from "./messages";

const ltr = (text: string) => `\u2066${text}\u2069`;

const arCount = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? few : many;

const arCount2 = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1
    ? one
    : n === 2
      ? two
      : n % 100 >= 3 && n % 100 <= 10
        ? `${n} ${few}`
        : `${n} ${many}`;

const arabicPlural = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? few : many;

const ltr2 = (text: string) => `⁦${text}⁩`;

const arCount3 = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`;

const typeName = (rule: string) => {
  const bare = rule.replace(/^\./, "");
  // With no slash at all this slice yields the whole rule, so it never comes out empty.
  return bare.slice(bare.lastIndexOf("/") + 1).toUpperCase();
};

const arPlural = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`;

const arSenders = (n: number) => ar2(n, ["مرسل واحد", "مرسلان", "مرسلين", "مرسلًا"]);

const ar2 = (n: number, forms: [string, string, string, string]) =>
  n === 1
    ? forms[0]
    : n === 2
      ? forms[1]
      : n % 100 >= 3 && n % 100 <= 10
        ? `${n} ${forms[2]}`
        : `${n} ${forms[3]}`;

const num = (v: number) => {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

const ar3 = (n: number, one: string, two: string, few: string, many: string) =>
  n === 0
    ? `0 ${many}`
    : n === 1
      ? one
      : n === 2
        ? two
        : n <= 10
          ? `${n} ${few}`
          : `${n} ${many}`;

const arDays = (d: number) =>
  d === 1
    ? "يوم واحد"
    : d === 2
      ? "يومان"
      : d % 100 >= 3 && d % 100 <= 10
        ? `${d} أيام`
        : `${d} يومًا`;

const arWords = (n: number) =>
  n === 1
    ? "كلمة واحدة"
    : n === 2
      ? "كلمتان"
      : n % 100 >= 3 && n % 100 <= 10
        ? `${n} كلمات`
        : `${n} كلمة`;

export const ar = {
  "agent-avatar": {
    withStatus: (name, status) => `${name}، ${status}`,
    status: { online: "متصل", away: "بعيد", busy: "مشغول", working: "يعمل" },
    participants: (count) =>
      count === 1
        ? "مشارك واحد"
        : count === 2
          ? "مشاركان"
          : count <= 10
            ? `${count} مشاركين`
            : `${count} مشاركًا`,
    more: (count, names) =>
      `${count === 1 ? "وشخص آخر" : count === 2 ? "وشخصان آخران" : `و${count} آخرون`}: ${names}`,
    list: (names) => names.join("، "),
  },
  "agent-composer": {
    modes: {
      ask: { label: "سؤال", hint: "يجيب عن الأسئلة ولا يغيّر شيئًا" },
      plan: { label: "تخطيط", hint: "يُعدّ خطة لتوافق عليها" },
      act: { label: "تنفيذ", hint: "يستطيع تعديل الملفات وتشغيل الأوامر" },
    },
    mode: "الوضع",
    placeholder: "صِف التغيير، @ لإضافة ملفات، / للأوامر",
    followUp: "أضف متابعة، وستُنفَّذ عندما ينتهي الوكيل",
    message: "الرسالة",
    commands: "الأوامر",
    files: "الملفات",
    switchModel: (model) => `النموذج: ${model}. تبديل النموذج`,
    tokens: (count) => `${ltr(count)} رمز`,
    totalTokens: (count) => `+ ${ltr(count)} رمز`,
    queued: (count) => `في الانتظار · ${count}`,
    queuedMessages: "الرسائل المنتظرة",
    removeQueued: (text) => `إزالة الرسالة المنتظرة: ${text}`,
    context: "السياق",
    remove: (name) => `إزالة ${name}`,
    add: "إضافة",
    addContext: "إضافة سياق",
    agentWorking: "الوكيل يعمل",
    working: "يعمل · الرسائل الجديدة تنتظر دورها",
    shortcuts: "الملفات · / الأوامر",
    stop: "إيقاف",
    queue: "إلى الانتظار",
    send: "إرسال",
    workingStatus: (queued) => `الوكيل يعمل${queued ? `، ${queued} في الانتظار` : ""}`,
  },
  "agent-question": {
    loading: "جارٍ تحميل السؤال",
    asks: (agent) => `يسأل ${agent}`,
    suggests: "يقترح",
    suggested: "مقترح",
    selected: "محدد",
    somethingElse: "شيء آخر…",
    otherPlaceholder: "أخبر الوكيل بما تريده بدلًا من ذلك",
    yourAnswer: "إجابتك",
    answer: "إرسال",
    quote: (text) => `«${text}»`,
    letAgentDecide: "دع الوكيل يقرر",
    send: (count) =>
      count === 1
        ? "إرسال خيار واحد"
        : count === 2
          ? "إرسال خيارين"
          : count <= 10
            ? `إرسال ${count} خيارات`
            : `إرسال ${count} خيارًا`,
    leftTo: (agent) => `تُرك القرار لـ${ltr(agent)}`,
    goingWith: (option) => `سيختار ${option}`,
    answerSent: "أُرسلت الإجابة",
    agentWillDecide: "سيقرر الوكيل",
    leftToAgent: "تُرك القرار للوكيل",
    undo: "تراجع",
  },
  "agent-status": {
    loading: "جارٍ تحميل حالة الوكيل",
    region: "حالة الوكيل",
    steps: "الخطوات المكتملة",
    stepDone: "اكتملت",
    done: "تم",
    stopped: "توقّف",
    failed: "فشل",
    stop: "إيقاف",
    stopAgent: "إيقاف الوكيل",
  },
  "artifact-panel": {
    loading: "جارٍ تحميل المخرَج",
    empty: "لا توجد إصدارات بعد",
    version: "الإصدار",
    previousVersion: "الإصدار السابق",
    nextVersion: "الإصدار التالي",
    of: "من",
    view: "العرض",
    preview: "معاينة",
    source: "الشيفرة",
    copySource: "نسخ الشيفرة",
    copied: "تم النسخ",
    download: "تنزيل",
    open: "فتح في علامة تبويب جديدة",
    versions: "الإصدارات",
    current: "الحالي",
    viewing: (label, current) => `تعرض ${label} · الإصدار الحالي ${current}`,
    restore: "استعادة هذا الإصدار",
    sourceCopied: "تم نسخ الشيفرة",
    status: (label, tab) => `${label}، ${tab === "source" ? "الشيفرة" : "معاينة"}`,
  },
  "attachment-preview": {
    loading: "جارٍ تحميل المرفقات",
    attachments: "المرفقات",
    remove: (name) => `إزالة ${name}`,
    open: (name) => `فتح ${name}`,
    uploading: (name) => `جارٍ رفع ${name}`,
    progress: (percent, size) => `${percent}% من ${ltr(size)}`,
    uploadFailed: "فشل الرفع",
    retry: "إعادة المحاولة",
    closePreview: "إغلاق المعاينة",
    uploadingStatus: (count) =>
      count === 1
        ? "جارٍ رفع ملف واحد"
        : count === 2
          ? "جارٍ رفع ملفين"
          : count <= 10
            ? `جارٍ رفع ${count} ملفات`
            : `جارٍ رفع ${count} ملفًا`,
    failedStatus: (count) =>
      count === 1
        ? "فشل رفع ملف واحد"
        : count === 2
          ? "فشل رفع ملفين"
          : count <= 10
            ? `فشل رفع ${count} ملفات`
            : `فشل رفع ${count} ملفًا`,
  },
  "background-agents": {
    loading: "جارٍ تحميل الوكلاء في الخلفية",
    status: {
      queued: "في الانتظار",
      running: "قيد التشغيل",
      waiting: "بحاجة إلى مراجعة",
      paused: "متوقف مؤقتًا",
      done: "اكتمل",
      failed: "فشل",
      cancelled: "أُلغي",
    },
    region: "الوكلاء في الخلفية",
    agents: "الوكلاء",
    review: "مراجعة",
    action: {
      pause: (name) => `إيقاف ${name} مؤقتًا`,
      resume: (name) => `استئناف ${name}`,
      open: (name) => `فتح ${name}`,
      cancel: (name) => `إلغاء ${name}`,
    },
    announce: {
      review: (name) => `جارٍ مراجعة ${name}`,
      pause: (name) => `أُوقف ${name} مؤقتًا`,
      resume: (name) => `استُؤنف ${name}`,
      open: (name) => `فُتح ${name}`,
      cancel: (name) => `أُلغي ${name}`,
    },
    card: (name, status, percent) => `${name}، ${status}، ${percent}%`,
  },
  "blast-radius": {
    loading: "جارٍ تحميل نطاق الضرر",
    hops: (depth) =>
      depth === 1
        ? "قفزة واحدة"
        : depth === 2
          ? "قفزتان"
          : depth <= 10
            ? `${depth} قفزات`
            : `${depth} قفزة`,
    affected: "متأثر",
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة كل عقدة.`,
    summary: (title, affected, total, center) =>
      `${title}: ${affected} من ${total} يمكن الوصول إليها من ${center} متأثرة`,
    reading: (node, flags) =>
      `${node.label}، ${node.kind}، ${node.hops}${flags.affected ? "، متأثر" : ""}${flags.indirect ? "، غير مباشر" : ""}${node.note ? `. ${node.note}` : ""}`,
  },
  breadcrumb: { navigation: "مسار التنقل" },
  "chart-card": {
    loading: "جارٍ تحميل المخطط",
    series: "السلاسل",
    label: "التسمية",
    total: "الإجمالي",
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة القيم.`,
    summary: (type, series, from, to) =>
      `مخطط ${{ bar: "أعمدة", line: "خطي", area: "مساحي", donut: "حلقي" }[type]} لـ${series.join("، ")} من ${from} إلى ${to}`,
  },
  "chat-thread": {
    loading: "جارٍ تحميل المحادثة",
    conversation: "المحادثة",
    today: "اليوم",
    yesterday: "أمس",
    unread: "غير مقروءة",
    jumpToLatest: "الانتقال إلى الأحدث",
    fresh: (count) => `${count} جديدة`,
  },
  "checkpoint-timeline": {
    loading: "جارٍ تحميل نقاط الاستعادة",
    title: "نقاط الاستعادة",
    turns: (n) => `${n} ${arCount(n, "دور", "أدوار", "أدوار", "دورًا")}`,
    files: (n) => `${n} ${arCount(n, "ملف", "ملفات", "ملفات", "ملفًا")}`,
    tick: (n, label, files, at) => `نقطة ${n}: ${label}، ملفات معدّلة: ${files}، ${at}`,
    panel: (n) => `نقطة الاستعادة ${n}`,
    heading: (n) => <>نقطة الاستعادة {n}</>,
    current: "الحالية",
    noFiles: "لم تتغير أي ملفات في هذا الدور",
    atCheckpoint: (n) => `عند النقطة ${n}`,
    position: (n, total) => (
      <>
        النقطة {n} من {total}
      </>
    ),
    previous: "النقطة السابقة",
    next: "النقطة التالية",
    drops: (n) =>
      n === 1
        ? "ستُحذف نقطة لاحقة واحدة"
        : n === 2
          ? "ستُحذف نقطتان لاحقتان"
          : n <= 10
            ? `ستُحذف ${n} نقاط لاحقة`
            : `ستُحذف ${n} نقطة لاحقة`,
    cancel: "إلغاء",
    restore: "استعادة",
    restoreHere: "الاستعادة إلى هنا",
    currentState: "الحالة الحالية",
    restored: (n, label) => `تمت الاستعادة إلى النقطة ${n}: ${label}`,
  },
  "clause-playbook": {
    loading: "جارٍ تحميل دليل البند",
    walkAway: "الانسحاب",
    fallback: "البديل",
    preferred: "المفضّل",
    edits: (n) => (n === 1 ? "تعديل" : n === 2 ? "تعديلان" : n <= 10 ? "تعديلات" : "تعديلًا"),
    noEdits: "لا تعديلات",
    market: "السوق",
    perDot: (n) =>
      `نقطة ≈ ${arCount2(n, "اتفاقية واحدة", "اتفاقيتان", "اتفاقيات", "اتفاقية")}`,
    ofMarket: "من السوق",
    chart: (total, _noun, preferred, pc) =>
      `توزيع السوق عبر ${total.toLocaleString("en-US")} اتفاقية. الموقف المفضّل ${preferred} عند p${pc}.`,
    thresholds: (clause) => `حدود ${clause}`,
    handle: (zone) => `بداية ${zone}`,
    pending: "غير مفعّل حتى التطبيق",
    live: "مفعّل في الدليل",
    discard: "تجاهل",
    apply: "تطبيق",
    decrease: "إنقاص",
    increase: "زيادة",
  },
  "code-block": {
    code: "الشيفرة",
    loading: "يجري تحميل الشيفرة",
    wrap: "التفاف الأسطر",
    unwrap: "إيقاف التفاف الأسطر",
    copy: "نسخ الشيفرة",
    copied: "تم النسخ",
    copiedStatus: "تم نسخ الشيفرة",
    showAll: (lines) => `عرض كل الأسطر (${lines})`,
    collapse: "طيّ",
  },
  "code-block.html": {
    code: "الشيفرة",
    loading: "يجري تحميل الشيفرة",
    copy: "نسخ الشيفرة",
    copied: "تم النسخ",
  },
  "command-palette.dialog": {
    title: "لوحة الأوامر",
    input: "البحث في الأوامر",
    placeholder: "اكتب أمرًا أو ابحث…",
    empty: "لا توجد نتائج.",
  },
  "color-picker": {
    color: "اللون",
    hex: "اللون الست عشري",
    hue: "تدرج اللون",
    saturation: "التشبع",
    lightness: "الإضاءة",
    presets: "ألوان جاهزة",
    chooseColor: (color) => `استخدام ${color}`,
  },
  "confirmation-card": {
    loading: "جارٍ تحميل الملخص",
    quantity: (item) => `الكمية: ${item}`,
    decrease: "إنقاص",
    increase: "زيادة",
    remove: (item) => `إزالة ${item}`,
    subtotal: "المجموع الفرعي",
    total: "الإجمالي",
    warning: "تنبيه: ",
    cancel: "إلغاء",
    edit: "تعديل",
    confirming: "جارٍ التأكيد…",
    confirmingStatus: "جارٍ التأكيد",
    undo: "تراجع",
    undoTimeLeft: "الوقت المتبقي للتراجع",
    seconds: (n) =>
      n === 1
        ? "ثانية واحدة"
        : n === 2
          ? "ثانيتان"
          : n >= 3 && n <= 10
            ? `${n} ثوانٍ`
            : `${n} ثانية`,
    secondsShort: String,
  },
  "context-window-meter": {
    loading: "جارٍ تحميل استخدام السياق",
    region: "نافذة السياق",
    meter: "استخدام نافذة السياق",
    valueText: (used, limit, percent) => `${used} من ${limit} رمز (${percent})`,
    compact: "ضغط",
    compacting: "جارٍ الضغط…",
    compactAria: "ضغط السياق",
    compactingAria: "جارٍ ضغط السياق",
    approaching: "السياق يقترب من الحد",
    nearLimit: "قريب من الحد",
    context: "السياق",
    ofLimit: (limit, percent) => (
      <>
        من {limit} · ممتلئ بنسبة {percent}
      </>
    ),
    warningZone: (left) => `في منطقة التحذير — يتبقى ${ltr(left)} رمز`,
    tinted: (percent) => `الخلايا الملوّنة تمثّل آخر ${percent}`,
    pinned: "مثبّت",
  },
  "conversation-list": {
    loading: "جارٍ تحميل المحادثات",
    chats: "المحادثات",
    newChat: "محادثة جديدة",
    search: "ابحث في المحادثات",
    clearSearch: "مسح البحث",
    noResults: "لا توجد محادثات مطابقة",
    tryAnother: "جرّب بحثًا آخر.",
    empty: "لا توجد محادثات بعد",
    groups: {
      pinned: "المثبّتة",
      today: "اليوم",
      yesterday: "أمس",
      week: "آخر 7 أيام",
      older: "الأقدم",
      recent: "الأخيرة",
    },
    agentWorking: "الوكيل يعمل",
    archived: (title) => `نُقلت «${title}» إلى الأرشيف`,
    deleted: (title) => `حُذفت «${title}»`,
    undo: "تراجع",
    archivedStatus: (title) => `نُقلت ${title} إلى الأرشيف. يمكنك التراجع.`,
    deletedStatus: (title) => `حُذفت ${title}. يمكنك التراجع.`,
    chatTitle: "عنوان المحادثة",
    actionsFor: (title) => `إجراءات ${title}`,
    pin: "تثبيت",
    unpin: "إلغاء التثبيت",
    rename: "إعادة التسمية",
    archive: "أرشفة",
    delete: "حذف",
  },
  "data-table": {
    loading: "جارٍ تحميل صفوف الجدول",
    rows: (count) => arabicPlural(count, "صف", "صفوف", "صفوف", "صفًا"),
    copyCsv: "نسخ بصيغة CSV",
    copiedCsv: "تم النسخ بصيغة CSV",
    filter: "تصفية الصفوف",
    clearFilter: "مسح البحث",
    selected: (count) => (count === 1 ? "محدد" : "محددة"),
    clearSelection: "مسح",
    selectAll: "تحديد كل صفوف هذه الصفحة",
    selectRow: (name) => `تحديد ${name}`,
    noMatch: "لا توجد صفوف مطابقة",
    noMatchDescription: (query) => `لا شيء يطابق «${query}».`,
    range: (from, to, total) => `${ltr2(`${from}–${to}`)} من ${total}`,
    previousPage: "الصفحة السابقة",
    nextPage: "الصفحة التالية",
    status: (count, sort) =>
      `${count} ${arabicPlural(count, "صف", "صفوف", "صفوف", "صفًا")}${sort ? `، مرتبة حسب ${sort.label} ${sort.dir === "asc" ? "تصاعديًا" : "تنازليًا"}` : ""}`,
  },
  "date-field": { previousMonth: "الشهر السابق", nextMonth: "الشهر التالي" },
  "delivery-heatmap": {
    loading: "جارٍ تحميل عمليات التسليم",
    range: "النطاق",
    ranges: { "1h": "ساعة", "24h": "24 ساعة", "7d": "7 أيام" },
    failing: {
      "1h": "5 دقائق فيها إخفاقات",
      "24h": "ساعة فيها إخفاقات",
      "7d": "يوم فيه إخفاقات",
    },
    fewer: "أقل",
    more: "أكثر",
    attempts: "المحاولات",
    delivered: "تم التسليم",
    failed: "فشلت",
    tipFailed: (failed) => `فشلت ${failed}`,
    tipOf: (attempts) => `من ${attempts}`,
    tipDelivered: (attempts) => `تم تسليم ${attempts}`,
    gridHint: "استخدم مفاتيح الأسهم للتنقل بين الخلايا.",
    cell: (c) =>
      `${ltr(c.endpoint)}، ${ltr(c.column)}: ${c.attempts} محاولة، فشلت ${c.failed}${c.status !== undefined ? `، الحالة ${c.status}` : ""}${c.failing ? "، متعثّرة" : ""}`,
    summary: (s) =>
      `${s.heading}${s.date ? `، ${s.date}` : ""}: ${arCount3(s.endpoints, "نقطة نهاية واحدة", "نقطتا نهاية", "نقاط نهاية", "نقطة نهاية")} على ${arCount3(s.columns, "عمود واحد", "عمودان", "أعمدة", "عمودًا")}، ${s.attempts} محاولة، فشلت ${s.failed}.${s.failing.length ? ` متعثّرة: ${s.failing.map((f) => `${ltr(f.endpoint)} عند ${ltr(f.column)}`).join("، ")}.` : " لا توجد إخفاقات."}`,
  },
  "deploy-timeline": {
    loading: "جارٍ تحميل عمليات النشر",
    compare: "مقارنة",
    rollback: "تراجع",
    compareAria: (target, live) => `قارن ${ltr(target)} مع ${ltr(live)}`,
    rollbackAria: (target) => `التراجع إلى ${ltr(target)}`,
    kinds: { prompt: "تعليمات", model: "نموذج" },
    live: "مباشر",
    canary: (share) => `كناري ${ltr(share)}`,
    rolledBack: "تم التراجع",
    belowMin: "دون الحد",
    rolledBackIn: (d) => `تم التراجع بعد ${d}`,
    backIn: (d) => `تراجع بعد ${d}`,
    min: (score) => `الحد ${score}`,
    points: (delta) => `${ltr(delta)} نقطة`,
    duration: (minutes) => {
      if (minutes < 60) {
        return `${Math.round(minutes)} دقيقة`;
      }
      const h = Math.floor(minutes / 60);
      const m = Math.round(minutes % 60);
      return m ? `${h} س ${m} د` : `${h} س`;
    },
    statLive: "مباشر",
    statEval: "التقييم",
    statDeploys: "عمليات النشر",
    regressions: (n) =>
      n === 1
        ? "تراجع واحد"
        : n === 2
          ? "تراجعان"
          : n <= 10
            ? `${n} تراجعات`
            : `${n} تراجعًا`,
    separator: "، ",
    marker: (version, kind, label) =>
      `${ltr(version)}، نشر ${kind}${label ? `: ${label}` : ""}`,
    evalScore: (score) => `التقييم ${score}`,
    rolledBackAfter: (d) => `تم التراجع عنه بعد ${d}`,
    belowMinimum: "دون الحد الأدنى",
    canaryAt: (share) => `كناري على ${ltr(share)} من الحركة`,
    deploysCount: (n) =>
      n === 1
        ? "عملية نشر واحدة"
        : n === 2
          ? "عمليتا نشر"
          : n <= 10
            ? `${n} عمليات نشر`
            : `${n} عملية نشر`,
    summaryLive: (version, score) => `المباشر ${ltr(version)} بتقييم ${score}`,
    summaryRegression: (version, change, after) =>
      `تراجع ${ltr(version)} بمقدار ${change}${after ? ` وأُلغي نشره بعد ${after}` : ""}`,
    summaryCanary: (version, share) => `${ltr(version)} في الكناري على ${share}`,
    columns: {
      version: "الإصدار",
      kind: "النوع",
      deployed: "تاريخ النشر",
      score: "درجة التقييم",
      change: "التغيير",
      status: "الحالة",
    },
    first: "الأول",
    statuses: {
      rolledBack: (d) => `أُلغي بعد ${d}`,
      below: "دون الحد الأدنى",
      canary: (share) => `كناري، ${ltr(share)} من الحركة`,
      live: "مباشر",
      replaced: "استُبدل",
    },
    selected: (version) => `تم تحديد ${ltr(version)}`,
  },
  "diverging-bars": {
    loading: "جارٍ تحميل مخطط التنبيهات",
    series: "السلاسل",
    label: "التاريخ",
    total: "الإجمالي",
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة الأعمدة.`,
    summary: (series, below, from, to, total) =>
      `أعمدة مكدّسة لـ${series.join("، ")}${below ? `، مع ${below} أسفل الخط` : ""}، من ${from} إلى ${to}، والإجمالي ${total}`,
    columnTotal: (total) => `الإجمالي ${total}`,
  },
  "dot-histogram": {
    loading: "جارٍ تحميل توزيع أزمنة الاستجابة",
    median: "الوسيط",
    p95: "p95",
    perDot: (count) => `النقطة = ${count}`,
    summary: (count, median, p95) => `${count}، الوسيط ${median}، p95 ${p95}`,
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة الأعمدة.`,
    range: (from, to, count) => `من ${from} إلى ${to}: ${count}`,
  },
  "drop-zone": {
    release: "أفلت للإرفاق",
    browse: "تصفّح الملفات",
    unsupported: "نوع غير مدعوم",
    tooLarge: (max) => `أكبر من ${ltr2(max)}`,
    tooMany: "عدد الملفات كبير جدًا",
    type: (rule) => (rule === "image/*" ? "الصور" : typeName(rule)),
    upTo: (max) => `حتى ${ltr2(max)}`,
  },
  "empty-state": { retry: "إعادة المحاولة" },
  "eval-race": {
    position: (rank) => `المركز ${rank}`,
    loading: "جارٍ تحميل سباق التقييم",
    subtitle: (models, cases) =>
      `${arPlural(models, "نموذج واحد", "نموذجان", "نماذج", "نموذجًا")} · ${cases} حالة`,
    leaderLine: (name, state, margin) =>
      `${state === "wins" ? "يفوز" : state === "finished" ? "أنهى أولًا" : "يتصدّر"} ${ltr(name)}${margin ? ` ${margin}` : ""}`,
    byLaps: (n) => `بفارق ${arPlural(n, "لفة واحدة", "لفتين", "لفات", "لفة")}`,
    byCases: (n) => `بفارق ${arPlural(n, "حالة واحدة", "حالتين", "حالات", "حالة")}`,
    byTime: (time) => `بفارق ${time}`,
    noRacers: "لا متسابقين بعد",
    casesScored: (perLap) => `الحالات المقيَّمة · اللفة = ${perLap}`,
    final: "نهائي",
    live: "مباشر",
    lapOf: (lap, laps) => `اللفة ${lap} من ${laps}`,
    lap: (lap) => `اللفة ${lap}`,
    fastestLap: (name) => `أسرع لفة · ${ltr(name)}`,
    firstLap: (perLap) => `اللفة الأولى · ${perLap} حالة`,
    columns: {
      pos: "#",
      model: "النموذج",
      laps: "اللفات",
      gap: "الفارق",
      last: "الأخيرة",
      best: "الأفضل",
    },
    leader: "المتصدّر",
    lapsBehind: (n) => `+${n} ${n >= 3 && n <= 10 ? "لفات" : "لفة"}`,
    standingsAria: (title) => `ترتيب ${title}. استخدم مفاتيح الأسهم للتنقل بين النماذج.`,
    table: {
      position: "المركز",
      model: "النموذج",
      scored: "الحالات المقيَّمة",
      lap: "اللفة",
      gap: "الفارق",
      last: "آخر لفة",
      best: "أفضل لفة",
    },
    of: (value, total) => `${value} من ${total}`,
    finished: "أنهى السباق",
    none: "لا شيء",
    focused: (rank, name, scored, total, gap) =>
      `المركز ${rank}، ${ltr(name)}، ${scored} من ${total} حالة، ${gap}`,
    status: (name, final) => `${final ? "يفوز" : "يتصدّر"} ${ltr(name)}`,
  },
  "eval-results": {
    loading: "جارٍ تحميل نتائج التقييم",
    region: (suite) => `نتائج التقييم: ${suite}`,
    running: (count, total) => (
      <>
        {count} من {total} قيد التشغيل
      </>
    ),
    cases: (total) => `${total} حالة`,
    up: "ارتفاع",
    down: "انخفاض",
    vsBaseline: (points) => <>{points} نقطة مقارنة بالأساس</>,
    filterCases: "تصفية الحالات",
    grid: "الحالات",
    status: {
      pending: "في الانتظار",
      running: "قيد التشغيل",
      pass: "ناجحة",
      fail: "فاشلة",
      regressed: "تراجع",
      improved: "تحسّن",
    },
    filters: {
      all: "الكل",
      failed: "الفاشلة",
      regressed: "التراجعات",
      improved: "التحسينات",
    },
    score: (score) => `الدرجة ${score}`,
    input: "المدخل",
    expected: "المتوقع",
    actual: "الفعلي",
    finished: (passed, total) => `انتهى التقييم: نجحت ${passed} من ${total}`,
    noChange: "بلا تغيير",
    better: (amount) => `أفضل · ${ltr(amount)}`,
    worse: (amount) => `أسوأ · ${ltr(amount)}`,
    baseline: "الأساس",
    candidate: "المرشّح",
    regressedCases: (count) => `حالات التراجع · ${count}`,
    nothingRegressed: "لا تراجعات.",
  },
  "file-changes": {
    loading: "جارٍ تحميل تغييرات الملفات",
    status: {
      added: "مُضاف",
      modified: "مُعدَّل",
      deleted: "محذوف",
      renamed: "مُعاد تسميته",
    },
    line: (n) => `السطر ${n}`,
    reverted: "تم التراجع",
    hunk: (n) => `الأسطر بدءًا من ${n}`,
    keepOrRevert: "الإبقاء على هذا المقطع أو التراجع عنه",
    keep: "إبقاء",
    revert: "تراجع",
    added: "مُضاف: ",
    removed: "محذوف: ",
    root: "الجذر",
    from: (path) => `سابقًا ${path}`,
    files: "الملفات المعدّلة",
    region: "تغييرات الملفات",
    empty: "لا توجد تغييرات للمراجعة",
    kept: "تم الإبقاء على المقطع",
    revertedStatus: "تم التراجع عن المقطع",
    applyingStatus: (kept, total) =>
      `جارٍ تطبيق ${kept} من ${total} ${arCount(total, "مقطع", "مقاطع", "مقاطع", "مقطعًا")}`,
    summary: (kept, total, files, roll) => (
      <>
        سيُطبَّق {roll(String(kept), true)} من {roll(String(total), true)}{" "}
        {arCount(total, "مقطع", "مقاطع", "مقاطع", "مقطعًا")} في {roll(String(files))}{" "}
        {arCount(files, "ملف", "ملفات", "ملفات", "ملفًا")}
      </>
    ),
    discard: "تجاهل الكل",
    apply: "تطبيق",
    applying: "جارٍ التطبيق…",
  },
  "form-card": {
    loading: "جارٍ تحميل النموذج",
    required: (field) => `حقل ${field} مطلوب`,
    invalidEmail: "أدخل بريدًا إلكترونيًا صالحًا",
    notANumber: "أدخل رقمًا",
    atLeast: (min) => `يجب ألا يقل عن ${min}`,
    atMost: (max) => `يجب ألا يزيد على ${max}`,
    yes: "نعم",
    no: "لا",
    requiredHint: "مطلوب",
    sending: "جارٍ الإرسال…",
    choose: "اختر…",
    submitted: "تم الإرسال",
    editAnswers: "تعديل الإجابات",
    attention: (count) =>
      count === 1
        ? "حقل واحد يحتاج إلى مراجعة"
        : count === 2
          ? "حقلان يحتاجان إلى مراجعة"
          : `${count} حقول تحتاج إلى مراجعة`,
  },
  "hex-density": {
    loading: "جارٍ تحميل خريطة الكثافة",
    above: "فوق",
    below: "تحت",
    bin: "خلية",
    densest: "الخلية الأكثر كثافة",
    fewer: "أقل",
    more: "أكثر",
    binsPeak: (bins) => `${bins} خلية · الذروة`,
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم للتنقل بين الخلايا.`,
    summary: (total, bins, densest, split) =>
      `${total} في ${bins} خلية${densest ? `، أكثفها ${densest}` : ""}${
        split ? `، ${split.above} و${split.below}، ${split.label}` : ""
      }`,
    reading: (side, x, y, count) =>
      `${side}: من ${x[0]} إلى ${x[1]}، من ${y[0]} إلى ${y[1]}، ${count}`,
  },
  "inbox-cleanup": {
    loading: "جارٍ تحميل المرسلين في البريد",
    senders: arSenders,
    inZone: "في المنطقة",
    open: "مفتوحة",
    summary: (s, rate) => {
      const skipped = Math.round(s.skippedPerWeek);
      return `${arSenders(s.count)} يرسل كلٌّ منهم ${ltr(`${num(s.zone.minPerWeek)}+`)} رسائل أسبوعيًا، وتفتح أقل من ${rate} منها. أي نحو ${ar2(skipped, ["رسالة واحدة", "رسالتين", "رسائل", "رسالة"])} أسبوعيًا لا تقرؤها.`;
    },
    empty: "لا يوجد أي مرسل في المنطقة. وسّعها لتجد نشرات يمكن إلغاؤها.",
    analyzing: (n) => `جارٍ توزيع ${arSenders(n)} حسب الحجم ونسبة الفتح…`,
    chart: (title, n) =>
      `${title}: ${arSenders(n)}. تنقّل بين المرسلين بالأسهم، واضغط Enter أو المسافة لتحديد مرسل في المنطقة.`,
    sender: ({ name, perWeek, openRate, state }) =>
      `${name}: ${perWeek}، نسبة الفتح ${openRate}${
        state === "selected"
          ? "، في المنطقة، سيُلغى الاشتراك"
          : state === "kept"
            ? "، في المنطقة، مُستبقى"
            : ""
      }.`,
    zone: (n, min, rate) =>
      `${arSenders(n)} في المنطقة: ${min} رسائل أسبوعيًا أو أكثر، ونسبة فتح أقل من ${rate}. `,
    minPerWeek: "أقل عدد رسائل أسبوعيًا في المنطقة",
    minPerWeekValue: (v) => `${v} أو أكثر`,
    maxOpenRate: "أعلى نسبة فتح في المنطقة",
    maxOpenRateValue: (v) => `نسبة فتح أقل من ${v}`,
    list: (zone) => `${zone}: المرسلون`,
    keepAll: "إبقاء الكل",
    digest: "ملخّص بدلًا منها",
    unsubscribe: (n, count) => (
      <>
        إلغاء الاشتراك من{count}
        {n === 1 ? "مرسل" : n === 2 ? "مرسلَين" : n <= 10 ? "مرسلين" : "مرسلًا"}
      </>
    ),
    unsubscribeLabel: (n) => `إلغاء الاشتراك من ${arSenders(n)}`,
  },
  "iso-bars": {
    loading: "جارٍ تحميل مخطط الرموز",
    total: "الإجمالي",
    period: "الفترة",
    instructions: (title) =>
      `${title}. استخدم السهمين الأيمن والأيسر للتنقل بين الفترات، والأعلى والأسفل للتبديل بين الصفين.`,
    summary: (title, series, from, to, highest) =>
      `${title}: ${series.join("، ")} من ${from} إلى ${to}${highest ? `، والأعلى ${highest}` : ""}`,
    reading: (period, row, values) =>
      `${period}، الصف ${row === "back" ? "الخلفي" : "الأمامي"}: ${values}`,
  },
  "json-viewer": {
    loading: `جارٍ تحميل ${ltr2("JSON")}`,
    summary: (values, branches) => `${values} قيمة · ${branches} كائنات ومصفوفات`,
    copyJson: "نسخ JSON",
    copied: "تم النسخ",
    expandAll: "توسيع الكل",
    collapseAll: "طي الكل",
    search: "ابحث في المفاتيح والقيم",
    clearSearch: "مسح البحث",
    copyPath: (path) => `نسخ المسار ${ltr2(path)}`,
    copyValue: (path) => `نسخ قيمة ${ltr2(path)}`,
    pathCopied: "تم نسخ المسار",
    noMatch: (query) => `لا شيء يطابق «${query}».`,
    matches: (count) =>
      count === 1
        ? "نتيجة واحدة"
        : count === 2
          ? "نتيجتان"
          : count % 100 >= 3 && count % 100 <= 10
            ? `${count} نتائج`
            : `${count} نتيجة`,
    hint: `انقر على مفتاح لنسخ مساره · ${ltr2("↑↓")} للتنقل، ${ltr2("→ ←")} للفتح والإغلاق`,
    copiedPathStatus: (path) => `تم نسخ ${ltr2(path)}`,
    valueCopied: "تم نسخ القيمة",
  },
  "key-hint": {
    command: "Command",
    control: "Control",
    option: "Option",
    shift: "Shift",
    enter: "Enter",
    up: "السهم لأعلى",
    down: "السهم لأسفل",
    left: "السهم لليسار",
    right: "السهم لليمين",
    backspace: "Backspace",
  },
  "keystroke-tracker": {
    loading: "جارٍ تحميل متتبّع ضربات المفاتيح",
  },
  "lap-timer": {
    sector: (n) => `ق${n}`,
    minutes: (m) => `${m} د`,
    loading: "جارٍ تحميل مؤقّت اللفّة",
    elapsed: (clock) => `الوقت المنقضي ${clock}`,
    onPace: "على الوتيرة",
    vsBest: (delta) => `${ltr(delta)} ث مقارنة بأفضل لفّة`,
    sectors: (done, total) => `${done} من ${total} مقاطع`,
    best: (time) => `الأفضل ${time}`,
    dial: (title, clock, delta, best) =>
      `${title}: انقضى ${clock}، ${ltr(delta)} ثانية مقارنة بأفضل لفّة ${best}.`,
    lap: "لفّة",
    caption: "أزمنة المقاطع مقارنة بالأفضل",
    sectorColumn: "المقطع",
    splitColumn: "الزمن",
    deltaColumn: "الفرق عن الأفضل",
    split: (label, time, delta) =>
      `${label}: ${time}، ${ltr(delta)} ثانية مقارنة بالأفضل.`,
    lapDone: (clock) => ` اللفّة ${clock}.`,
  },
  "match-field": {
    loading: "جارٍ تحميل المطابقات",
    above: (count, threshold) => `${count} فوق ${ltr2(threshold)}`,
    chart: (title) => `${title}. استخدم مفاتيح الأسهم للتنقل بين النتائج.`,
    summary: (title, strong, total, threshold, best) =>
      `${title}: ${strong} من ${total} فوق ${ltr2(threshold)}${best ? `، الأفضل ${best.name} بنسبة ${ltr2(best.score)}` : ""}`,
    status: (name, sector, score) => `${name}، ${sector}، تطابق بنسبة ${ltr2(score)}`,
  },
  "mcp-servers": {
    loading: "جارٍ تحميل خوادم MCP",
    status: {
      connected: "متصل",
      connecting: "جارٍ الاتصال",
      "needs-auth": "يحتاج إلى تفويض",
      error: "خطأ",
    },
    title: "خوادم MCP",
    toolsEnabled: (enabled, total) => (
      <>
        {enabled} من {total} {arCount(total, "أداة", "أدوات", "أدوات", "أداة")} مفعّلة
      </>
    ),
    connected: (connected, total) => (
      <>
        {connected} من {total} متصلة
      </>
    ),
    toolCount: (on, total) =>
      `${on}/${total} ${arCount(total, "أداة", "أدوات", "أدوات", "أداة")}`,
    allTools: "كل الأدوات",
    allToolsOn: (server) => `كل الأدوات في ${server}`,
    toolOn: (tool, server) => `${tool} في ${server}`,
    authorize: "تفويض",
    reconnect: "إعادة الاتصال",
    search: "ابحث في الأدوات",
    noMatch: "لا توجد أدوات مطابقة",
    noMatchQuery: (query) => `لا نتائج لـ «${query}».`,
    clear: "مسح البحث",
  },
  "memory-panel": {
    loading: "جارٍ تحميل الذكريات",
    title: "الذاكرة",
    count: (count, total) => (
      <>
        {count}{" "}
        {total === 1 ? "ذكرى" : total === 2 ? "ذكريان" : total <= 10 ? "ذكريات" : "ذكرى"}
      </>
    ),
    search: "بحث",
    searchMemories: "البحث في الذكريات",
    clearSearch: "مسح البحث",
    scope: "النطاق",
    scopes: { all: "الكل", user: "المستخدم", project: "المشروع", session: "الجلسة" },
    noMatch: "لا ذكريات مطابقة",
    noMatchHint: "جرّب بحثًا أو نطاقًا آخر.",
    empty: "لا شيء محفوظ بعد",
    emptyHint: "تظهر الذكريات كلما تعلّم الوكيل.",
    footer: "يقرأ الوكيل هذه الذكريات في بداية كل تشغيل.",
    undo: "تراجع عن النسيان",
    forgot: (text) => `نُسيت «${text}». يمكنك التراجع.`,
    restored: "استُعيدت الذكرى",
    updated: "حُدّثت الذكرى",
    editField: "تعديل الذكرى",
    new: "جديدة",
    pinned: "مثبّتة",
    editHint: "Enter للحفظ · Esc للإلغاء",
    edit: (text) => `تعديل «${text}»`,
    forget: (text) => `نسيان «${text}»`,
  },
  "message-branches": {
    loading: "جارٍ تحميل نسخ الرسالة",
    kinds: { original: "الأصلية", regenerated: "مُعاد إنشاؤها", edited: "طلب معدَّل" },
    editedPrompt: "طلب معدَّل: ",
    regenerate: "إعادة إنشاء الرد",
    region: "نسخ الرد",
    switchVersion: "التبديل بين النسخ",
    previous: "النسخة السابقة",
    next: "النسخة التالية",
    branches: "الفروع",
    announce: (current, total, label) => `النسخة ${current} من ${total}، ${label}`,
  },
  "message-log": {
    loading: "جارٍ تحميل سجل الرسائل",
    showEvents: "عرض الأحداث",
    filters: { all: "الكل", failed: "فشلت", retrying: "قيد الإعادة" },
    search: "ابحث في الأحداث",
    searchQuery: (q) => `بحث: ${ltr(q)}`,
    closeSearch: "إغلاق البحث",
    last: (m) => `آخر ${m} دقيقة`,
    lastShort: (m) => `آخر ${m} د`,
    perDot: (n) => `النقطة = ${n} حدثًا`,
    clearWindow: "مسح النافذة الزمنية",
    dragHint: "اسحب لاختيار نافذة زمنية",
    failingSince: (time) => `يفشل منذ ${time}`,
    timeWindow: "النافذة الزمنية",
    windowText: (range) =>
      `${ltr(range)}. الأسهم تحرّكها، وShift مع الأسهم يغيّر حجمها، وEscape يمسحها.`,
    allText: (m) => `كل الدقائق الـ${m}. اضغط مفتاح سهم لاختيار نافذة.`,
    summary: (m, delivered, failed) =>
      `آخر ${m} دقيقة: تم تسليم ${delivered}، وفشل ${failed}.`,
    mostly: (detail) => `، أغلبها ${ltr(detail)}`,
    columns: {
      event: "الحدث",
      status: "الحالة",
      attempts: "المحاولات",
      latency: "زمن الاستجابة",
      time: "الوقت",
    },
    retrying: "قيد الإعادة",
    failed: "فشل",
    tries: (count, max, list) => `${count} من ${max} محاولات: ${list}`,
    attemptStatus: (status, code) =>
      ({
        delivered: "تم التسليم",
        failed: `فشل${code ? ` ${code}` : ""}`,
        scheduled: "مجدولة",
        sending: "قيد الإرسال",
      })[status],
    noMatch: "لا توجد أحداث مطابقة",
    nothingMatches: (q, range) =>
      `لا شيء يطابق «${ltr(q)}»${range ? ` بين ${ltr(range)}` : ""}.`,
    noEvents: (filter, range) =>
      `${filter === "failed" ? "لا توجد أحداث فاشلة" : filter === "retrying" ? "لا توجد أحداث قيد الإعادة" : "لا توجد أحداث"}${range ? ` بين ${ltr(range)}` : ""}.`,
    delivered: "تم التسليم",
    scheduled: "مجدولة",
    of: (shown, total) => `${shown} من ${total}`,
    eventsCount: (n, range) =>
      `${ar3(n, "حدث واحد", "حدثان", "أحداث", "حدثًا")}${range ? ` بين ${ltr(range)}` : ""}`,
    attempts: "المحاولات",
    sending: "جارٍ الإرسال…",
    tryAt: (n, time) => `المحاولة ${n} · ${time}`,
    responseBody: "نص الاستجابة",
    tryN: (n) => `المحاولة ${n}`,
    copied: "تم النسخ",
    copyBody: "نسخ نص الاستجابة",
    noResponse: "لا توجد استجابة بعد.",
    emptyBody: "نص الاستجابة فارغ.",
    copyCurl: "نسخ cURL",
    replay: "إعادة الإرسال",
    sendingButton: "جارٍ الإرسال",
    bodyCopied: "تم نسخ نص الاستجابة",
    curlCopied: "تم نسخ أمر cURL",
  },
  "mirror-strips": {
    loading: "جارٍ تحميل مقارنة الجولات",
    perDot: (count) => `النقطة = ${count}`,
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة الأعمدة.`,
  },
  "modal-sheet": { close: "إغلاق" },
  "model-picker": {
    loading: "جارٍ تحميل النماذج",
    capabilities: { vision: "الرؤية", tools: "الأدوات", reasoning: "الاستدلال" },
    lacks: (capability) => `لا يدعم ${capability}`,
    choose: "اختر نموذجًا",
    trigger: (model) => `النموذج: ${model ?? "لا شيء"}. تغيير النموذج`,
    search: "ابحث في النماذج",
    searchPlaceholder: "ابحث عن نموذج أو قدرة",
    models: "النماذج",
    count: (count) =>
      count === 1
        ? "نموذج واحد"
        : count === 2
          ? "نموذجان"
          : count <= 10
            ? `${count} نماذج`
            : `${count} نموذجًا`,
    recommended: "موصى به لهذه المهمة",
    noMatch: (query) => `لا توجد نماذج تطابق «${query}».`,
    columns: { speed: "السرعة", price: "السعر", context: "السياق" },
    columnsShort: { speed: "السرعة", price: "السعر", context: "السياق" },
    thisChat: "هذه المحادثة",
    usage: (input, output) => `الإدخال ${input} · الإخراج ${output}`,
    summary: (m) =>
      `${ltr2(m.name)} · ${m.speed} رمزًا في الثانية · ${ltr2(m.input)} / ${ltr2(m.output)} لكل مليون · السياق ${ltr2(m.context)}`,
    pick: "اختر نموذجًا للمقارنة.",
    wouldCost: (next, current) => `ستكلّف هذه المحادثة ${next} بدلًا من ${current}.`,
    option: (m) =>
      [
        m.name,
        m.provider,
        m.reason ? `موصى به: ${m.reason}` : "",
        `${m.speed} رمزًا في الثانية`,
        `$${m.input} للإدخال و$${m.output} للإخراج لكل مليون رمز`,
        `السياق ${m.context}`,
        m.capabilities.join("، "),
        m.missing.length ? `ينقصه: ${m.missing.join("، ")}` : "",
      ]
        .filter(Boolean)
        .join("، "),
  },
  "popover-panel": { close: "إغلاق" },
  "prompt-suggestions": {
    loading: "جارٍ تحميل الاقتراحات",
    suggestedPrompts: "اقتراحات للطلبات",
    suggestedFollowUps: "اقتراحات للمتابعة",
    moreSuggestions: "مزيد من الاقتراحات",
    loadingSuggestions: "جارٍ تحميل اقتراحات جديدة",
  },
  "radar-chart": {
    loading: "جارٍ تحميل مخطط المهارات",
    axis: "المحور",
    instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة كل محور.`,
    summary: (title, series, values, strongest) =>
      `${title}: ${series} ${values}. الأقوى في ${strongest}.`,
  },
  "radial-dots": {
    loading: "جارٍ تحميل دورة التشغيل",
    instructions: (title, hourly) =>
      `${title}. استخدم مفاتيح الأسهم لقراءة كل ${hourly ? "ساعة" : "قسم"}.`,
    summary: (title, label, value) => `${title}: الذروة في ${label} بعدد ${value}`,
  },
  "range-slider": { minimum: "الحد الأدنى", maximum: "الحد الأقصى" },
  "rate-limits": {
    loading: "جارٍ تحميل حدود المعدّل",
    title: "حدود المعدّل",
    healthy: "سليم",
    throttled: "مقيّد",
    perMinute: "في الدقيقة",
    left: (remaining, limit) => (
      <>
        يتبقى {remaining} من {limit}
      </>
    ),
    meter: (label) => `${label} المتبقية في الدقيقة`,
    meterValue: (remaining, limit, resets) =>
      `يتبقى ${remaining} من ${limit}، يُعاد الضبط خلال ${resets}`,
    full: "ممتلئ",
    resetsIn: (time) => <>يُعاد الضبط خلال {time}</>,
    seconds: (n) => `${n} ث`,
    countdown: (n) => <>{n} ث</>,
    outOf: (label) => `نفدت ${label}`,
    rateLimited: "تم تقييد المعدّل",
    capacityBack: "عادت السعة — يمكن تشغيل الاستدعاءات المنتظرة",
    retryAfter: (time) => <>إعادة المحاولة خلال {time}</>,
    retryAfterText: (time) => `إعادة المحاولة خلال ${time}`,
    retryNow: "أعد المحاولة الآن",
    timeUntilRetry: "الوقت حتى إعادة المحاولة",
    waiting: (count) =>
      count === 1
        ? "استدعاء واحد في الانتظار"
        : count === 2
          ? "استدعاءان في الانتظار"
          : count <= 10
            ? `${count} استدعاءات في الانتظار`
            : `${count} استدعاءً في الانتظار`,
    tokens: (tokens) => `${ltr(tokens)} رمز`,
    cleared: "رُفع تقييد المعدّل",
    limited: (time) => `تم تقييد المعدّل، إعادة المحاولة خلال ${time}`,
  },
  "renewal-rings": {
    loading: "جارٍ تحميل التجديدات",
    title: "التجديدات",
    heading: "المدة المتبقية",
    subtitle: (m) => `الأشهر الـ${m} القادمة · من اليوم`,
    pill: (c, d) => `${c} خلال ${d} يومًا`,
    shown: (s, t) => `${s} من ${t} معروضة`,
    today: "اليوم",
    daysLeft: (d) =>
      d === 1
        ? "يوم متبقٍ"
        : d === 2
          ? "يومان متبقيان"
          : d % 100 >= 3 && d % 100 <= 10
            ? "أيام متبقية"
            : "يومًا متبقيًا",
    inDays: (d) => `خلال ${d} يومًا`,
    term: "المدة",
    notice: "الإشعار",
    windowDays: (d) => `${d} يومًا`,
    dLeft: (d) => `متبقٍ ${arDays(d)}`,
    ends: "ينتهي",
    acv: "القيمة السنوية",
    autoRenew: "تجديد تلقائي",
    yes: "نعم",
    no: "لا",
    noticeDue: "موعد الإشعار",
    noNotice: "لا يوجد",
    noticeAt: (date, d) =>
      d < 0 ? `${date}، انقضى` : d === 0 ? `${date}، اليوم` : `${date}، بعد ${arDays(d)}`,
    hint: "أشر إلى حلقة أو انتقل إليها بـ Tab لعرض العقد.",
    empty: "لا تجديدات في هذه الفترة.",
    noticeUnit: (d) => `خلال ${d} يومًا`,
    autoRenewUnit: (t) => `من ${t}`,
    upForRenewal: "للتجديد",
    chart: (h) => `${h}. تنقّل بين العقود بالأسهم، واضغط Enter للتحديد.`,
    contract: (c) =>
      `${c.name}: ينتهي في ${c.ends}، متبقٍ ${arDays(c.days)}، القيمة السنوية ${c.value}، ${c.autoRenew ? "يتجدد تلقائيًا" : "لا يتجدد تلقائيًا"}، الإشعار: ${c.notice}.`,
    summary: (h, t, m, w, d) =>
      `${h}: ${t} عقدًا تنتهي خلال الأشهر الـ${m} القادمة، منها ${w} خلال ${d} يومًا.`,
  },
  "response-feedback": {
    helpful: "مفيدة",
    notHelpful: "غير مفيدة",
    copy: "نسخ",
    copied: "تم النسخ",
    regenerate: "إعادة التوليد",
    thanks: "شكرًا",
    whatWentWrong: "ما الخطأ؟",
    whatStoodOut: "ما الذي لفت انتباهك؟",
    reasons: "الأسباب",
    note: "إضافة ملاحظة",
    notePlaceholder: "إضافة ملاحظة (اختياري)",
    cancel: "إلغاء",
    send: "إرسال الملاحظات",
    sentThanks: "شكرًا — سنستفيد من ذلك في التحسين.",
    undo: "تراجع",
    question: "ما رأيك في هذه الإجابة؟",
    rating: "التقييم",
    scale: ["سيئة", "ضعيفة", "مقبولة", "جيدة", "ممتازة"],
    announceSent: "تم إرسال الملاحظات",
    announceHelpful: "تم وضع علامة مفيدة",
    announceOpen: "أخبرنا بما حدث من خطأ",
  },
  "result-carousel": {
    loading: "جارٍ تحميل النتائج",
    results: "نتائج",
    previous: "النتائج السابقة",
    next: "النتائج التالية",
    track: (title) => `${title}، مرّر أفقيًا`,
    slide: (index, total, title) => `${index} من ${total}: ${title}`,
    outOfFive: "من 5",
  },
  "run-trace": {
    loading: "جارٍ تحميل تتبّع التشغيل",
    region: "تتبّع التشغيل",
    kinds: { llm: "نموذج", tool: "أداة", agent: "وكيل", retrieval: "استرجاع" },
    zoomPath: "مسار التكبير",
    wholeRun: "التشغيل كاملًا",
    running: "قيد التشغيل",
    failed: "فشل",
    block: (name, kind, duration, failed) =>
      `${ltr(name)}، ${kind}، ${ltr(duration)}${failed ? "، فشل" : ""}. تكبير`,
    tokensShort: (tokens) => `${ltr(tokens)} رمز`,
    tokens: (tokens) => `${ltr(tokens)} رمز`,
    hint: "انقر على كتلة لتكبيرها، وEsc للرجوع",
    excluded: "استُبعدت فترات الوكلاء — فهي تغلّف ما بداخلها",
    metric: "المقياس",
    metrics: { time: "الوقت", tokens: "الرموز", cost: "التكلفة" },
    errors: (count) => `فشل ${count}`,
    share: (name, metric) => `حصة ${ltr(name)} من ${metric}`,
    waiting: "في انتظار الفترات…",
    recording: "جارٍ التسجيل",
    finishedIn: "انتهى خلال",
    spans: (count) => <>{count} فترة</>,
    finished: (time) => `انتهى التشغيل خلال ${ltr(time)}`,
  },
  "select-field.combobox": { searching: "جارٍ البحث", searchingList: "جارٍ البحث…" },
  "slot-picker": {
    loading: "جارٍ تحميل المواعيد المتاحة",
    pickTime: "اختر موعدًا",
    timesIn: (zone) => `الأوقات بتوقيت ${zone}`,
    theirTime: "توقيتهم",
    day: "اليوم",
    availableTimes: "المواعيد المتاحة",
    slot: (day, time, { busy, suggested }) =>
      `${day} ${ltr2(time)}${busy ? "، محجوز" : ""}${suggested ? "، مقترح" : ""}`,
    duration: (minutes) => `${minutes} د`,
    suggested: "مقترح",
    busy: "محجوز",
    confirm: "تأكيد",
    selected: (day, time) => `تم اختيار ${day} ${ltr2(time)}`,
    meetingTime: "موعد الاجتماع",
    inviteSent: "أُرسلت الدعوة",
    pickAnother: "اختيار موعد آخر",
    confirmed: (day, time) => `تم تأكيد ${day} ${ltr2(time)}`,
  },
  "source-list": {
    loading: "جارٍ تحميل المصادر",
    sources: "المصادر",
    source: (n, title) => `المصدر ${n}: ${title}`,
    count: (sources) =>
      sources === 1
        ? "مصدر واحد"
        : sources === 2
          ? "مصدران"
          : sources <= 10
            ? `${sources} مصادر`
            : `${sources} مصدرًا`,
    summary: (sites, claims) =>
      `${sites === 1 ? "موقع واحد" : sites === 2 ? "موقعان" : `${sites} مواقع`} · ${claims === 1 ? "ادعاء واحد موثّق" : claims === 2 ? "ادعاءان موثّقان" : `${claims} ادعاءات موثّقة`}`,
    supports: "يدعم:",
    opensInNewTab: "يُفتح في علامة تبويب جديدة",
  },
  "stat-grid": {
    loading: "جارٍ تحميل الإحصاءات",
    flat: "دون تغيير",
    better: "، تحسّن",
    worse: "، تراجع",
    goalProgress: (percent, goal) => `${percent}% من ${goal}`,
  },
  "streaming-message": {
    loading: "جارٍ تحميل الرد",
    messageFrom: (model) => `رسالة من ${model}`,
    responding: "يكتب الرد…",
    thinking: "يفكّر…",
    thoughtFor: (seconds) =>
      `فكّر ${seconds === 1 ? "ثانية واحدة" : seconds === 2 ? "ثانيتين" : seconds <= 10 ? `${seconds} ثوانٍ` : `${seconds} ثانية`}`,
    sources: "المصادر",
    source: (index, title, site) => `المصدر ${index}: ${title} (${site})`,
    interrupted: "انقطع الرد.",
    genericError: "حدث خطأ ما.",
    retry: "إعادة المحاولة",
    regenerate: "إعادة توليد الرد",
    copy: "نسخ الرسالة",
    copied: "تم النسخ",
    complete: "اكتمل الرد",
    failed: "تعذّر الرد",
  },
  "table-of-contents": { title: "في هذه الصفحة", navigation: "محتوى الصفحة" },
  "terminal-output": {
    loading: "جارٍ تحميل مخرجات الطرفية",
    running: "قيد التشغيل",
    exit: (code) => `رمز الخروج ${code}`,
    region: (command) => `الطرفية: ${command}`,
    output: (command) => `مخرجات ${command}`,
    waiting: "في انتظار المخرجات…",
    error: "خطأ: ",
    jump: "الانتقال إلى الأحدث",
    lines: (n, count) => (
      <>
        {n} {arCount(count, "سطر", "أسطر", "أسطر", "سطرًا")}
      </>
    ),
    copy: "نسخ",
    copied: "تم النسخ",
    stop: "إيقاف",
    finished: (command, success, code, time) =>
      `${success ? "اكتمل" : "فشل"} ${command} برمز الخروج ${code} بعد ${time}`,
  },
  "text-field.search": { clear: "مسح البحث" },
  "tick-gauge": {
    loading: "جارٍ تحميل مقياس النجاح",
    target: (label) => `الهدف ${label}`,
  },
  toast: { region: "الإشعارات", dismiss: "إغلاق الإشعار" },
  "tone-rewrite": {
    formal: "رسمي",
    casual: "ودّي",
    brief: "موجز",
    detailed: "مفصّل",
    register: (x) =>
      x <= -0.6
        ? "رسمي"
        : x <= -0.2
          ? "رسمي إلى حدّ ما"
          : x < 0.2
            ? "محايد"
            : x < 0.6
              ? "ودّي إلى حدّ ما"
              : "ودّي",
    tone: "النبرة",
    aboutWords: (n) => `نحو ${arWords(n)}`,
    estimate: (count, n) => (
      <>
        ≈ {count} {n % 100 >= 3 && n % 100 <= 10 ? "كلمات" : "كلمة"}
      </>
    ),
    words: (n) => `${n} كلمة`,
    remove: (name) => `إزالة ${name}`,
    from: (origin) => `من ${origin}`,
    instructions: "تعليمات إعادة الصياغة",
    placeholder: "أخبر النموذج كيف يعيد صياغة النص",
    addContext: "إضافة سياق",
    model: "النموذج",
    length: "الطول",
    dictate: "إملاء صوتي",
    rewrite: "إعادة الصياغة",
    stop: "إيقاف",
    stopWriting: "إيقاف الكتابة",
    writing: "جارٍ الكتابة",
    done: "تم",
    ready: "جاهز",
    progress: (current, total) => (
      <>
        {current} من {total}
      </>
    ),
    replace: "استبدال التحديد",
    insert: "إدراج أسفله",
    copy: "نسخ",
    copyRewrite: "نسخ النص الجديد",
    copied: "تم النسخ",
    followUps: "متابعات",
    // oxlint-disable-next-line unicorn/no-thenable -- display-label key, not a thenable method
    then: "ثم",
    rewriteReady: (n) => `النص الجديد جاهز، ${arWords(n)}`,
    padHelp: ({ formal, casual, brief, detailed }) =>
      `تنقل الأسهم يمينًا ويسارًا بين ${formal} و${casual}، وأعلى وأسفل بين ${brief} و${detailed}. يعيد Home الضبط إلى محايد.`,
  },
  "tool-approval-queue": {
    loading: "جارٍ تحميل طلبات الأذونات",
    title: "طلبات الأذونات",
    waiting: (n) => <>{n} بانتظارك</>,
    allClear: "لا شيء معلّق",
    selected: (n) => <>تم تحديد {n}</>,
    clear: "مسح",
    deny: "رفض",
    approve: "موافقة",
    approveFor: (scope) =>
      ({
        once: "موافقة لمرة واحدة",
        session: "موافقة لهذه الجلسة",
        always: "موافقة دائمة",
      })[scope],
    grantFor: "مدة الإذن",
    scopes: { once: "مرة واحدة", session: "هذه الجلسة", always: "دائمًا" },
    risk: { high: "خطورة عالية", medium: "خطورة متوسطة", low: "خطورة منخفضة" },
    riskShort: { high: "عالية", medium: "متوسطة", low: "منخفضة" },
    requests: "الطلبات",
    emptyTitle: "لا شيء للمراجعة",
    emptyDescription: "ستظهر الطلبات الجديدة هنا.",
    select: (title) => `تحديد ${title}`,
    resolved: (n) => `تمت معالجتها · ${n}`,
    outcome: (decision, scope) =>
      decision === "approved"
        ? {
            once: "تمت الموافقة لمرة واحدة",
            session: "تمت الموافقة لهذه الجلسة",
            always: "تمت الموافقة دائمًا",
          }[scope]
        : "مرفوض",
    undo: "تراجع",
    decided: (title, count, decision, scope) => {
      const subject = count === 1 ? title : `${count} طلبات`;
      if (decision === "denied") {
        return `${subject}: مرفوض`;
      }
      return `${subject}: ${{ once: "تمت الموافقة لمرة واحدة", session: "تمت الموافقة لهذه الجلسة", always: "تمت الموافقة دائمًا" }[scope]}`;
    },
    backInQueue: (title) => `أُعيد ${title} إلى قائمة الانتظار`,
  },
  "tool-call-block": {
    loading: "جارٍ تحميل استدعاء الأداة",
    status: {
      pending: "في الانتظار",
      running: "قيد التشغيل",
      success: "تم",
      error: "فشل",
    },
    arguments: "الوسائط",
    result: "النتيجة",
    failed: "فشل استدعاء الأداة.",
    retry: "إعادة المحاولة",
    copy: (section) => `نسخ ${section}`,
    copied: (section) => `تم نسخ ${section}`,
  },
  "tool-call-graph": {
    subtitle: (agent, calls) => `${agent} · ${calls} استدعاء`,
    p50: "الوسيط",
    loading: "جارٍ تحميل مخطط استدعاءات الأدوات",
    title: "مخطط استدعاءات الأدوات",
    metrics: { calls: "الاستدعاءات", latency: "زمن الاستجابة", errors: "الأخطاء" },
    nouns: {
      calls: "حجم الاستدعاءات",
      latency: `زمن الاستجابة ${ltr("p50")}`,
      errors: "معدل الأخطاء",
    },
    edgeMetric: "مقياس الروابط",
    calls: "الاستدعاءات",
    errorRate: "معدل الأخطاء",
    retries: "إعادات المحاولة",
    node: (label, calls, latency, errors, highest) =>
      `${ltr(label)}: ${calls} استدعاء، ${ltr(`p50 ${latency}`)}، ${errors} أخطاء${highest ? `، الأعلى في ${highest}` : ""}`,
    callCount: (calls) => `${calls} استدعاء`,
    err: "أخطاء",
    highest: (noun, label) => `الأعلى في ${noun}: ${ltr(label)}`,
  },
  "usage-summary": {
    loading: "جارٍ تحميل ملخص الاستخدام",
    title: "الاستخدام",
    subtitle: (days, tokens) => (
      <>
        آخر {days} {days <= 10 ? "أيام" : "يومًا"} · {tokens} رمز
      </>
    ),
    up: "ارتفاع",
    down: "انخفاض",
    vsPrevious: (percent) => <>{percent} مقارنة بالفترة السابقة</>,
    chart: "التكلفة اليومية حسب النموذج. استخدم مفاتيح الأسهم للتنقل بين الأيام.",
    tokens: (tokens) => `${tokens} رمز`,
    overBudget: "تجاوز الميزانية",
    closeToBudget: "قريب من الميزانية",
    budget: "الميزانية الشهرية",
    budgetUsed: "المستخدم من الميزانية",
    budgetValue: (spent, limit, percent) => `${spent} من ${limit} (${percent})`,
    budgetWarning: (percent) => `استُخدم ${percent} من الميزانية`,
  },
  "user-message": {
    loading: "جارٍ تحميل الرسالة",
    bytes: (n) =>
      n < 1024
        ? `${n} بايت`
        : n < 1024 * 1024
          ? `${Math.round(n / 1024)} ك.ب`
          : `${(n / 1024 / 1024).toFixed(1)} م.ب`,
    attachments: "المرفقات",
    image: "صورة",
    file: "ملف",
    edit: "تعديل الرسالة",
    copy: "نسخ الرسالة",
    copied: "تم النسخ",
    cancel: "إلغاء",
    saveAndResend: "حفظ وإعادة الإرسال",
    sending: "جارٍ الإرسال",
    notSent: "لم تُرسل",
    failed: "لم تُرسل الرسالة",
    retry: "إعادة المحاولة",
    sent: "أُرسلت",
    edited: "معدّلة",
  },
  "voice-session": {
    you: "أنت",
    thinking: "تفكّر",
    listening: "تستمع",
    connecting: "جارٍ الاتصال",
    muted: "مكتوم",
    onHold: "في الانتظار",
    speaking: (agentName) => `${agentName} تتحدث`,
    voice: (voiceLabel) => `صوت ${voiceLabel}`,
    voicePicker: (voiceLabel) => `الصوت: ${voiceLabel}`,
    callTime: (time) => `مدة المكالمة ${time}`,
    emptyTranscript: "سيظهر النص المكتوب هنا أثناء حديثك.",
    interrupted: "مقاطعة",
    interruptedNote: " (مقاطعة)",
    mute: "كتم",
    unmute: "إلغاء الكتم",
    hold: "انتظار",
    resume: "استئناف",
    end: "إنهاء",
  },
  "action-button": {
    copy: "نسخ إلى الحافظة",
    copyValue: (label) => `نسخ ${label}`,
    copied: "تم النسخ",
  },
  "command-palette": {
    input: "البحث في الأوامر",
    placeholder: "اكتب أمرًا أو ابحث…",
    empty: "لا توجد نتائج.",
  },
  "command-palette.trigger": { search: "بحث…" },
  "data-table.definition": { required: "مطلوب" },
  "link.pager": { pagination: "التنقل بين الصفحات", previous: "السابق", next: "التالي" },
  "sidebar-nav": { count: (count) => `${count} عناصر` },
} satisfies AllMessages;
