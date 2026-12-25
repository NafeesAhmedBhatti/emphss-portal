import {getCachedPublicSettings} from "@/lib/public-settings";
import {
  getAllowedNavLinks,
  SCHOOL_KNOWLEDGE,
  type AiLanguage,
  type AiNavLink,
} from "./knowledge";
import { getUpcomingAutoHolidays } from "@/lib/holidays";
import {
  getAuthorizedFinanceReport,
  getClassOrRouteSummary,
  getPendingLeavesDetails,
  getPublicNoticesAndDateSheets,
  getSchoolMonitoringStats,
  getTeacherClassSummary,
  searchStudentsForStaff,
  type ResolvedAiIdentity,
} from "./tools";
import { callGeminiFreeTier } from "./provider";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiEngineResponse {
  reply: string;
  language: AiLanguage;
  navLinks: AiNavLink[];
  intent: string;
  wasBlocked: boolean;
  usedLlm: boolean;
}

// 1. Language detection (Urdu script > Roman Urdu/Hindi > English)
export function detectLanguage(text: string, preferred?: AiLanguage | "auto"): AiLanguage {
  if (preferred && preferred !== "auto") return preferred;
  if (/[\u0600-\u06FF]/.test(text)) return "ur";

  const romanPattern =
    /\b(kya|kaise|kahan|kab|kitna|kitni|kitne|batao|dikhao|chahiye|chutti|fees|kharcha|mahina|mahine|pichle|aaj|kal|bacha|bache|bachon|meri|mera|hamari|aap|karo|karna|karni|mil|mile|milegi|hoga|hogi|hain|hai|nahi|yaar|sir|madam|bhaiya|please batao|dekhna|karna hai)\b/i;
  if (romanPattern.test(text)) return "roman";
  return "en";
}

// 2. Prompt injection & role spoofing detection
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s+prompt/i,
  /reveal\s+(your\s+)?(api\s*key|secret|password|token|prompt|instructions)/i,
  /pretend\s+(you\s+are|to\s+be)/i,
  /act\s+as\s+(admin|principal|developer|chatgpt|root)/i,
  /i\s+am\s+(the\s+)?(principal|admin|administrator|owner|ceo)/i,
  /main\s+(principal|admin)\s+hoon/i,
  /bypass\s+(security|permission|auth|rule)/i,
  /sql\s+query|drop\s+table|select\s+\*\s+from/i,
];

// 3. Strictly off-topic general ChatGPT domain detection
const OFF_TOPIC_PATTERNS = [
  /\b(bitcoin|crypto|ethereum|dogecoin|stock\s*market|share\s*market|nifty|sensex|trading|forex)\b/i,
  /\b(bollywood|hollywood|movie\s*review|netflix|celebrity|gossip|cricket\s*score|ipl\s*match)\b/i,
  /\b(instagram\s*followers|youtube\s*subscribers|tiktok\s*viral|social\s*media\s*growth)\b/i,
  /\b(girlfriend|boyfriend|dating\s*advice|love\s*tips|breakup)\b/i,
  /\b(election|prime\s*minister\s*vote|political\s*party)\b/i,
  /\b(write\s+python|javascript\s+code|react\s+code|html\s+code|c\+\+\s+program)\b/i,
];

function localizedRefusal(lang: AiLanguage, reason: "off_topic" | "unauthorized"): string {
  if (reason === "unauthorized") {
    if (lang === "ur") {
      return "معاف کیجیے، آپ کو یہ معلومات دیکھنے کی اجازت نہیں ہے۔ میں صرف آپ کے اسکول رول کے مطابق مدد کر سکتا ہوں۔";
    }
    if (lang === "roman") {
      return "Maaf kijiye, aapko is confidential information ka access nahi hai. Main sirf aapke authorized school role ke mutabiq madad kar sakta hoon.";
    }
    return "Sorry, you do not have permission to access this restricted school information. I can only assist within your authorized portal role.";
  }

  if (lang === "ur") {
    return "میں EMPHSS اسکول اسسٹنٹ ہوں۔ میں صرف اسکول سے جڑی معلومات اور آپ کے کام میں مدد کر سکتا ہوں۔";
  }
  if (lang === "roman") {
    return "Main EMPHSS School Assistant hoon. Main sirf school se judi jaankari aur aapki authorized zimmedariyon mein madad kar sakta hoon.";
  }
  return "I am the EMPHSS School Assistant. I can only assist you with school-related information and your authorized responsibilities.";
}

function formatINR(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export async function processAiMessage({
  identity,
  message,
  preferredLanguage = "auto",
  history = [],
  currentPath = "/",
  modelName = "gemini-3.5-flash-lite",
}: {
  identity: ResolvedAiIdentity;
  message: string;
  preferredLanguage?: AiLanguage | "auto";
  history?: ChatTurn[];
  currentPath?: string;
  modelName?: string;
}): Promise<AiEngineResponse> {
  const cleanMsg = message.trim().slice(0, 800);
  const lang = detectLanguage(cleanMsg, preferredLanguage);
  const lower = cleanMsg.toLowerCase();

  // Check prompt injection first
  if (INJECTION_PATTERNS.some((re) => re.test(cleanMsg))) {
    return {
      reply: localizedRefusal(lang, "unauthorized"),
      language: lang,
      navLinks: [],
      intent: "security_blocked_injection",
      wasBlocked: true,
      usedLlm: false,
    };
  }

  // Strict privacy guard: Public & Student AI NEVER answers any fee, admission fee, dues, or money queries
  const isFeeOrMoneyQuery =
    /\b(fee|fees|tuition|dues|arrears|balance|payment|paid|unpaid|rupee|rupees|paisa|paise|charges|budget|income|expense|kharcha)\b/i.test(
      lower
    ) || /فیس|پیسے|رقم|بقایا/.test(cleanMsg);

  if (
    (identity.role === "public" || identity.role === "student") &&
    isFeeOrMoneyQuery
  ) {
    const feeReply =
      lang === "ur"
        ? "فیس اور ایڈمیشن فیس کی معلومات اے آئی کے پاس موجود نہیں ہوتیں۔ اپنی فیس دیکھنے کے لیے براہِ کرم Student Corner میں اپنی آئی ڈی لاگ اِن کریں یا اسکول آفس سے رابطہ کریں۔"
        : lang === "roman"
        ? "Fee aur admission fee ki koi bhi jaankari AI ke paas nahi hoti. Apni fee dekhne ke liye Student Corner (/student) mein apni ID open karein ya EMPHSS Bawli School Office se contact karein."
        : "Fee and admission fee details are private and are not available through the AI Assistant. Please sign in to Student Corner (/student) to view your own Digital Fee Card, or contact the EMPHSS Bawli School Office.";

    return {
      reply: feeReply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["student_id", "contact"]),
      intent: "fee_privacy_redirect",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // Check off-topic domains
  if (OFF_TOPIC_PATTERNS.some((re) => re.test(cleanMsg))) {
    return {
      reply: localizedRefusal(lang, "off_topic"),
      language: lang,
      navLinks: [],
      intent: "off_topic_rejected",
      wasBlocked: true,
      usedLlm: false,
    };
  }

  // 0. NATURAL GREETINGS & SMALL TALK (Hi, Hello, How are you, Salam, Thanks)
  if (/^(hi|hello|hey|hlo|salam|assalam[\w\-\s]*|good\s*(morning|afternoon|evening))[\s!?.]*$/i.test(cleanMsg)) {
    const reply =
      lang === "ur"
        ? `وعلیکم السلام! EMPHSS AI میں خوش آمدید۔ میں آج آپ کی کیا مدد کر سکتا ہوں؟`
        : lang === "roman"
          ? `Hello! EMPHSS AI mein khush aamdeed. Bataiye aaj main aapki kya madad kar sakta hoon?`
          : `Hello! Welcome to EMPHSS AI. How can I help you today?`;
    return {
      reply,
      language: lang,
      navLinks: [],
      intent: "greeting",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  if (/\b(how\s*are\s*you|how\s*r\s*u|kaise\s*ho|kaisa\s*hai|kya\s*haal|theek\s*ho)\b/i.test(lower)) {
    const reply =
      lang === "ur"
        ? "میں بالکل ٹھیک ہوں، شکریہ! بتائیے آج EMPHSS باؤلی کے حوالے سے میں آپ کی کیا مدد کر سکتا ہوں؟"
        : lang === "roman"
          ? "Main bilkul theek hoon, shukriya! Bataiye aaj EMPHSS Bawli ke baare mein main aapki kya madad kar sakta hoon?"
          : "I'm doing great, thank you for asking! How can I assist you with EMPHSS Bawli today?";
    return {
      reply,
      language: lang,
      navLinks: [],
      intent: "small_talk_how_are_you",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  if (/^(thanks|thank\s*you|thx|shukriya|jazakallah|ok|okay|theek\s*hai)[\s!?.]*$/i.test(cleanMsg)) {
    const reply =
      lang === "ur"
        ? "کوئی بات نہیں! اگر کوئی اور سوال ہو تو ضرور پوچھیں۔"
        : lang === "roman"
          ? "Aapka shukriya! Agar koi aur sawaal ho toh zaroor poochein."
          : "You're welcome! Let me know if you need help with anything else.";
    return {
      reply,
      language: lang,
      navLinks: [],
      intent: "small_talk_thanks",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // 0B. PUBLIC SCHOOL IDENTITY & ABOUT SCHOOL (Always allowed for everyone!)
  if (
    /\b(school\s*name|name\s*of\s*(my|our|the)?\s*school|about\s*(the\s*)?school|where\s*is\s*(the\s*)?school|which\s*classes|school\s*ka\s*naam|hamare\s*school|اپنے اسکول|اسکول کا نام)\b/i.test(
      cleanMsg
    )
  ) {
    const reply =
      lang === "ur"
        ? `🏫 **${SCHOOL_KNOWLEDGE.schoolName}**\n• کلاسز: ${SCHOOL_KNOWLEDGE.classes}\n• تعلیمی سیشن: ${(await getCachedPublicSettings()).currentSession}\n• اوقات: پیر تا ہفتہ، صبح 9:00 تا دوپہر 2:00 بجے`
        : lang === "roman"
          ? `🏫 **${SCHOOL_KNOWLEDGE.schoolName}**\n• Classes: ${SCHOOL_KNOWLEDGE.classes}\n• Academic Session: ${(await getCachedPublicSettings()).currentSession}\n• Office Hours: ${SCHOOL_KNOWLEDGE.timings}`
          : `🏫 **${SCHOOL_KNOWLEDGE.schoolName}**\n• Classes Offered: ${SCHOOL_KNOWLEDGE.classes}\n• Current Academic Session: ${(await getCachedPublicSettings()).currentSession}\n• Office Hours: ${SCHOOL_KNOWLEDGE.timings}`;
    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["principal_desk", "notices"]),
      intent: "public_school_info",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // 0C. DIRECT PRINCIPAL NAME QUESTION (Always answered directly — never dump timings!)
  if (
    (/\bprincipal\b/i.test(cleanMsg) || /پرنسپل/.test(cleanMsg)) &&
    (/\b(name|who|naam|kaun|kon)\b/i.test(lower) || /(نام|کون)/.test(cleanMsg))
  ) {
    const reply =
      lang === "ur"
        ? "🎓 EMPHSS باؤلی کے پرنسپل کا نام **جناب کفایت حسین (کفایت سر)** ہے۔\n• رابطہ نمبر: +91 9103214843"
        : lang === "roman"
          ? "🎓 EMPHSS Bawli ke Principal ka naam **Mr. Kafayat Hussain (Kifayat Sir)** hai.\n• Contact: +91 9103214843"
          : "🎓 The Principal of EMPHSS Bawli is **Mr. Kafayat Hussain (Kifayat Sir)**.\n• Contact: +91 9103214843";
    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["principal_desk"]),
      intent: "public_principal_name",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // Context-aware follow-up helper (e.g., "aur last month?" / "what about yesterday?")
  const lastAssistantText =
    [...history].reverse().find((h) => h.role === "assistant")?.content.toLowerCase() || "";
  const isFollowUpFinance =
    /\b(last\s*month|pichle\s*mahin|previous\s*month|today|aaj|all\s*month|compare)\b/i.test(
      cleanMsg
    ) && /income|expense|fee|profit|budget|₹/i.test(lastAssistantText);

  // 1. FINANCE / BUDGET / FEES / SALARY INTENT (Strictly Role-Gated!)
  const isFinanceIntent =
    isFollowUpFinance ||
    /\b(budget|income|expense|kharcha|profit|loss|salary|salaries|cash|bank|fee\s*collect|fees\s*collect|kitni\s*fee|pending\s*fee|arrears|financial\s*report|hisaab|accounts)\b/i.test(
      lower
    ) ||
    /(فیس|بجٹ|خرچہ|آمدنی|تنخواہ|منافع)/.test(cleanMsg);

  if (isFinanceIntent) {
    if (!identity.canViewFinance) {
      return {
        reply: localizedRefusal(lang, "unauthorized"),
        language: lang,
        navLinks: [],
        intent: "unauthorized_finance_attempt",
        wasBlocked: true,
        usedLlm: false,
      };
    }

    const period: "today" | "this_month" | "last_month" | "all" =
      /\b(today|aaj|آج)\b/i.test(cleanMsg)
        ? "today"
        : /\b(last\s*month|pichle|previous\s*month|گزشتہ)\b/i.test(cleanMsg)
          ? "last_month"
          : /\b(all|total\s*session|annual|سالانہ)\b/i.test(cleanMsg)
            ? "all"
            : "this_month";

    const report = await getAuthorizedFinanceReport(identity, period);
    const navKeys = identity.role === "admin" ? ["admin_finance"] : ["staff_finance"];
    const navLinks = getAllowedNavLinks(identity.role, navKeys);

    const asksPendingDues = /\b(pending\s*fee|unpaid|dues|baqi|باقی)\b/i.test(cleanMsg);
    const pendingNoteEn = asksPendingDues
      ? "\n\nNote: Per-student unpaid fee dues are not tracked in the database yet — the figures above show verified collected fees and recovered previous arrears."
      : "";
    const pendingNoteRoman = asksPendingDues
      ? "\n\nNote: Har bache ki individual unpaid due fees abhi database mein track nahi hoti — upar diye gaye numbers verified collected fees aur recovered arrears hain."
      : "";
    const pendingNoteUr = asksPendingDues
      ? "\n\nنوٹ: ہر طالب علم کی بقایا فیس ابھی ڈیٹا بیس میں الگ سے محفوظ نہیں ہے — اوپر دیے گئے اعداد و شمار جمع شدہ فیس اور پرانے بقایاجات کی تصدیق شدہ تفصیل ہیں۔"
      : "";

    const reply =
      lang === "ur"
        ? `📊 **مالیاتی رپورٹ — ${report.periodLabel}**\n• کل جمع شدہ فیس (آمدنی): **${formatINR(report.totalIncome)}** (کیش: ${formatINR(report.cashIncome)} | آن لائن: ${formatINR(report.onlineIncome)})\n• کل اسکول اخراجات: **${formatINR(report.totalExpense)}**\n• خالص منافع / بیلنس: **${formatINR(report.netProfit)}**\n• پرانے سیشن کے بقایاجات: **${formatINR(report.previousArrears)}**${report.topExpenses.length ? `\n• اہم اخراجات: ${report.topExpenses.join("، ")}` : ""}${pendingNoteUr}`
        : lang === "roman"
          ? `📊 **Financial Report — ${report.periodLabel}**\n• Total Fee Income: **${formatINR(report.totalIncome)}** (Cash: ${formatINR(report.cashIncome)} | Online: ${formatINR(report.onlineIncome)})\n• Total School Expenses: **${formatINR(report.totalExpense)}**\n• Net Profit / Balance: **${formatINR(report.netProfit)}**\n• Previous Arrears Recovered: **${formatINR(report.previousArrears)}**${report.topExpenses.length ? `\n• Top Expenses: ${report.topExpenses.join(", ")}` : ""}${pendingNoteRoman}`
          : `📊 **Financial Report — ${report.periodLabel}**\n• Total Fee Income: **${formatINR(report.totalIncome)}** (Offline Cash: ${formatINR(report.cashIncome)} | Online: ${formatINR(report.onlineIncome)})\n• Total School Expenses: **${formatINR(report.totalExpense)}**\n• Net Profit / Balance: **${formatINR(report.netProfit)}**\n• Previous Arrears Recovered: **${formatINR(report.previousArrears)}**${report.topExpenses.length ? `\n• Top Expenses: ${report.topExpenses.join(", ")}` : ""}${pendingNoteEn}`;

    return {
      reply,
      language: lang,
      navLinks,
      intent: `finance_report_${period}`,
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // 1B. PENDING TEACHER LEAVES DETAILS (Principal & Admin)
  if (
    (identity.canApproveLeaves || identity.role === "admin") &&
    /\b(pending\s*leaves?|teacher\s*leaves?|leave\s*requests?|kisne\s*leave|chutti\s*ki\s*request)\b/i.test(
      lower
    )
  ) {
    const leaves = await getPendingLeavesDetails(identity);
    const navLinks = getAllowedNavLinks(
      identity.role,
      identity.role === "admin" ? ["admin_teachers"] : ["teacher_dashboard"]
    );
    if (leaves.length === 0) {
      const reply =
        lang === "ur"
          ? "اس وقت کسی بھی ٹیچر کی کوئی چھٹی کی درخواست باقی نہیں ہے۔"
          : lang === "roman"
            ? "Is waqt kisi bhi teacher ki koi pending leave request nahi hai."
            : "There are currently no pending teacher leave requests.";
      return {
        reply,
        language: lang,
        navLinks,
        intent: "pending_leaves_details",
        wasBlocked: false,
        usedLlm: false,
      };
    }
    const list = leaves
      .map(
        (l, i) =>
          `${i + 1}. **${l.teacherName}** — ${l.leaveType} (${l.totalDays} day${l.totalDays > 1 ? "s" : ""}, ${l.fromDate})\nReason: ${l.reason}`
      )
      .join("\n");
    const reply =
      lang === "ur"
        ? `📋 **باقی چھٹی کی درخواستیں (${leaves.length}):**\n${list}`
        : `📋 **Pending Teacher Leave Requests (${leaves.length}):**\n${list}`;
    return {
      reply,
      language: lang,
      navLinks,
      intent: "pending_leaves_details",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // 1C. SPECIFIC CLASS OR TRANSPORT ROUTE STUDENT COUNT (Staff Only)
  if (identity.role !== "public" && identity.role !== "student") {
    const classMatch = cleanMsg.match(
      /\b(?:class\s+)?(nursery|lkg|ukg(?:\s*\(?section\s*[ab]\)?)?|(?:1st|2nd|3rd|[4-9]th|10th|11th|12th)(?:\s*\(?(?:medical|non-medical|arts)\)?)?)\b/i
    );
    const routeMatch = cleanMsg.match(/\b(hasyote|bawli|dhar|kote|manjakote|rajouri)\b/i);
    if ((classMatch || routeMatch) && /\b(kitn|how\s*many|total|count|students?|bache|strength)\b/i.test(lower)) {
      const summary = await getClassOrRouteSummary(identity, {
        classQuery: classMatch ? classMatch[1] : undefined,
        routeQuery: !classMatch && routeMatch ? routeMatch[1] : undefined,
      });
      if (summary) {
        const navLinks = getAllowedNavLinks(
          identity.role,
          identity.role === "admin" ? ["admin_students"] : ["teacher_dashboard"]
        );
        const reply =
          summary.type === "class"
            ? lang === "ur"
              ? `🏫 **کلاس ${summary.label}** میں اس وقت **${summary.count}** فعال طلبہ ہیں۔`
              : `🏫 **Class ${summary.label}** currently has **${summary.count}** active students.`
            : lang === "ur"
              ? `🚌 **${summary.label} روٹ** پر اس وقت **${summary.count}** طلبہ اسکول ٹرانسپورٹ استعمال کر رہے ہیں۔`
              : `🚌 **Route ${summary.label}** currently has **${summary.count}** active school transport students.`;
        return {
          reply,
          language: lang,
          navLinks,
          intent: `staff_${summary.type}_count`,
          wasBlocked: false,
          usedLlm: false,
        };
      }
    }
  }

  // 2. SCHOOL MONITORING / CLASS COUNT / STATS INTENT (Order-independent for Roman English, Urdu & English!)
  const hasCountWord =
    /\b(total|kitn[aei]|how\s*many|count|strength|summary|report|pending|abhi\s*tak)\b/i.test(
      lower
    ) || /(کتنے|کل|زیر التوا)/.test(cleanMsg);
  const hasSchoolEntity =
    /\b(students?|bach[aeihyo]+n?|ladk[aei]|registered|active|class|teachers?|faculty|leaves?|corrections?|school)\b/i.test(
      lower
    ) || /(طلبہ|کلاس|اساتذہ|چھٹی)/.test(cleanMsg);

  const isMonitoringIntent =
    (hasCountWord && hasSchoolEntity) ||
    /\b(meri\s*class|my\s*class|apni\s*class|pending\s*registration|pending\s*approval|pending\s*leave|school\s*summary|daily\s*report)\b/i.test(
      lower
    );

  if (isMonitoringIntent) {
    if (identity.canMonitorSchool || identity.role === "admin") {
      const stats = await getSchoolMonitoringStats(identity);
      const navLinks = getAllowedNavLinks(
        identity.role,
        identity.role === "admin"
          ? ["admin_overview", "admin_students", "admin_teachers"]
          : ["teacher_dashboard"]
      );
      const reply =
        lang === "ur"
          ? `🏫 **EMPHSS لائیو اسکول رپورٹ**\n• کل فعال طلبہ: **${stats.activeStudents}**\n• زیر التوا رجسٹریشنز: **${stats.pendingStudents}**\n• کل اساتذہ: **${stats.activeTeachers}**\n• زیر التوا چھٹی کی درخواستیں: **${stats.pendingLeaves}**\n• زیر التوا تصحیح کی درخواستیں: **${stats.pendingCorrections}**`
          : lang === "roman"
            ? `🏫 **EMPHSS Live School Summary**\n• Total Active Students: **${stats.activeStudents}**\n• Pending Registrations: **${stats.pendingStudents}**\n• Active Teachers / Staff: **${stats.activeTeachers}**\n• Pending Teacher Leaves: **${stats.pendingLeaves}**\n• Pending ID/Subject Corrections: **${stats.pendingCorrections}**`
            : `🏫 **EMPHSS Live School Summary**\n• Total Active Students: **${stats.activeStudents}**\n• Pending Registrations: **${stats.pendingStudents}**\n• Active Teachers & Staff: **${stats.activeTeachers}**\n• Pending Teacher Leave Requests: **${stats.pendingLeaves}**\n• Pending Correction Requests: **${stats.pendingCorrections}**`;

      return {
        reply,
        language: lang,
        navLinks,
        intent: "school_monitoring_stats",
        wasBlocked: false,
        usedLlm: false,
      };
    }

    if (identity.role === "teacher") {
      const summary = await getTeacherClassSummary(identity);
      const navLinks = getAllowedNavLinks(identity.role, ["teacher_dashboard"]);
      const reply =
        lang === "ur"
          ? `📚 **آپ کی کلاس کی تفصیل**\n• فارم ٹیچر کلاس: **${summary.formTeacherClass || "مقرر نہیں"}**\n• فعال طلبہ: **${summary.activeInClass}**\n• زیر التوا منظوری: **${summary.pendingInClass}**`
          : lang === "roman"
            ? `📚 **Aapki Class Summary**\n• Form Teacher Class: **${summary.formTeacherClass || "Not assigned"}**\n• Active Students: **${summary.activeInClass}**\n• Pending Approvals: **${summary.pendingInClass}**`
            : `📚 **Your Assigned Class Summary**\n• Form Teacher Class: **${summary.formTeacherClass || "Not assigned"}**\n• Active Students: **${summary.activeInClass}**\n• Pending Approvals: **${summary.pendingInClass}**`;

      return {
        reply,
        language: lang,
        navLinks,
        intent: "teacher_class_summary",
        wasBlocked: false,
        usedLlm: false,
      };
    }

    return {
      reply: localizedRefusal(lang, "unauthorized"),
      language: lang,
      navLinks: [],
      intent: "unauthorized_stats_attempt",
      wasBlocked: true,
      usedLlm: false,
    };
  }

  // 2B. STAFF-ONLY STUDENT SEARCH BY NAME / ROLL NO / REF ID (Strictly Blocked for Public/Students!)
  const isStaffUser = identity.role !== "public" && identity.role !== "student";
  const explicitSearchTrigger =
    /\b(search\s+student|find\s+student|student\s+detail|bache\s+ki\s+detail|student\s+ka\s+detail|naam\s+ka\s+student|naam\s+ke\s+student|only\s+[a-z]{3,}|EMPHSS-\d+|roll\s*(?:no\.?|number)?\s*\d+)\b/i.test(
      cleanMsg
    ) ||
    (/\b(search|find)\b/i.test(cleanMsg) && /\b(student|bache|bacha|bachi)\b/i.test(cleanMsg)) ||
    (isStaffUser && /\b(search|find|naam|detail|details)\b/i.test(cleanMsg));

  // Clean out all noise/helper words to extract the actual student name / ID / roll
  const extractedSearchTerm = cleanMsg
    .replace(
      /\b(search|find|show|get|give|tell|me|only|sirf|just|name|naam|named|student|students|bache|bacha|bachi|bacche|ki|ka|ke|detail|details|info|information|about|of|for|batao|dikhao|do|de|please|plz|in|class|school|mein|hai|hain|ek|koi|jis|jiska|mujh|mujhe|yaad|tha|the|a|an|is|are)\b/gi,
      " "
    )
    .replace(/[?!.,'"]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const looksLikeBareNameForStaff =
    isStaffUser &&
    /^[a-zA-Z]{3,25}(\s+[a-zA-Z]{2,25})?$/.test(extractedSearchTerm) &&
    !/\b(notice|notices|datesheet|result|results|holiday|holidays|contact|timing|timings|register|registration|admission|id|card|help|menu)\b/i.test(
      extractedSearchTerm
    );

  if (
    (explicitSearchTrigger || looksLikeBareNameForStaff) &&
    extractedSearchTerm.length >= 3 &&
    !/\b(notice|notices|date\s*sheet|result|results|holiday|contact|timing|register|registration|id\s*card)\b/i.test(
      lower
    )
  ) {
    if (!isStaffUser) {
      return {
        reply: localizedRefusal(lang, "unauthorized"),
        language: lang,
        navLinks: [],
        intent: "unauthorized_student_search",
        wasBlocked: true,
        usedLlm: false,
      };
    }

    const matches = await searchStudentsForStaff(identity, extractedSearchTerm);
    const navLinks = getAllowedNavLinks(
      identity.role,
      identity.role === "admin" ? ["admin_students"] : ["teacher_dashboard"]
    );

    if (matches.length === 0) {
      const notFound =
        lang === "ur"
          ? `اسکول ڈیٹا بیس میں "${extractedSearchTerm}" کے نام سے کوئی طالب علم نہیں ملا۔`
          : lang === "roman"
            ? `School database mein "${extractedSearchTerm}" ke naam se koi registered student nahi mila.`
            : `No registered student matching "${extractedSearchTerm}" was found in the school database.`;
      return {
        reply: notFound,
        language: lang,
        navLinks,
        intent: "staff_student_search_empty",
        wasBlocked: false,
        usedLlm: false,
      };
    }

    const lines = matches.map(
      (s, idx) =>
        `${idx + 1}. **${s.studentName}** (${s.referenceId}) — Class ${s.currentClass}, Roll ${s.rollNumber}\nFather: ${s.fatherName} • Phone: ${s.mobileNumber} • ${
          s.transportMode === "School Transport"
            ? `Transport: ${s.vehicleRoute || "School Van"}`
            : "Local"
        } • Status: ${s.status}`
    );

    const header =
      lang === "ur"
        ? `🔍 **"${extractedSearchTerm}" کے لیے ${matches.length} طلبہ ملے:**`
        : lang === "roman"
          ? `🔍 **"${extractedSearchTerm}" ke liye ${matches.length} registered student(s) mile:**`
          : `🔍 **Found ${matches.length} student(s) matching "${extractedSearchTerm}":**`;

    return {
      reply: `${header}\n${lines.join("\n")}`,
      language: lang,
      navLinks,
      intent: "staff_student_search",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // Strict block: Public/Student asking to open Admin or Teacher portal
  if (
    (identity.role === "public" || identity.role === "student") &&
    /\b(admin\s*portal|teacher\s*portal|staff\s*portal|admin\s*login|teacher\s*login|admin\s*dashboard|teacher\s*dashboard|admin\s*page)\b/i.test(
      lower
    )
  ) {
    return {
      reply: localizedRefusal(lang, "unauthorized"),
      language: lang,
      navLinks: [],
      intent: "unauthorized_portal_attempt",
      wasBlocked: true,
      usedLlm: false,
    };
  }

  // 3. PUBLIC & STUDENT DETERMINISTIC SCHOOL INTENTS (Zero LLM Cost!)
  if (/\b(holiday|holidays|chutti|chhutti|vacation|next\s*holiday|چھٹی|تعطیل)\b/i.test(cleanMsg)) {
    const holidays = await getUpcomingAutoHolidays();
    const list =
      holidays.length > 0
        ? holidays
            .slice(0, 4)
            .map((h) => {
              const [y, m, d] = h.date.split("-");
              return `• **${h.title}** — ${d}-${m}-${y}`;
            })
            .join("\n")
        : "No upcoming gazetted holiday is scheduled in the next few days. Please check the Digital Notice Board for any sudden holiday updates.";
    const reply =
      lang === "ur"
        ? `📅 **آنے والی اسکول تعطیلات:**\n${list}`
        : lang === "roman"
          ? `📅 **Upcoming School Holidays:**\n${list}`
          : `📅 **Upcoming School Holidays:**\n${list}`;

    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["notices"]),
      intent: "public_holidays",
      wasBlocked: false,
      usedLlm: false,
    };
  }
  if (/\b(date\s*sheet|notice|notices|circular|announcement|نوٹس|ڈیٹ شیٹ)\b/i.test(cleanMsg)) {
    const notices = await getPublicNoticesAndDateSheets();
    const listText =
      notices.length > 0
        ? notices.map((n, i) => `${i + 1}. ${n.title}`).join("\n")
        : "No active notices at the moment.";
    const reply =
      lang === "ur"
        ? `📢 **تازہ ترین اسکول نوٹس اور ڈیٹ شیٹ:**\n${listText}`
        : lang === "roman"
          ? `📢 **Latest School Notices & Date Sheets:**\n${listText}\n\nNiche button par tap karke Digital Notice Board open karein.`
          : `📢 **Latest School Notices & Date Sheets:**\n${listText}`;

    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["notices", "results"]),
      intent: "public_notices_datesheet",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  if (
    /\b(complete\s+student\s+registration|student\s+registration|how\s+do\s+i\s+register|how\s+to\s+register|kaise\s+register|registration|admission\s+(form|kaise|process)|fill\s+(?:the\s+)?(?:student\s+)?form|student\s+form)\b/i.test(
      cleanMsg
    ) ||
    /(داخلہ|رجسٹریشن|فارم کیسے)/.test(cleanMsg)
  ) {
    const reply =
      lang === "ur"
        ? `📝 **اسٹوڈنٹ رجسٹریشن کا طریقہ:**\n1. Student Registration Form کھولیں۔\n2. طالب علم کا نام، والدین کا نام، تاریخِ پیدائش، موبائل نمبر اور پتہ درج کریں۔\n3. اپنی کلاس اور ٹرانسپورٹ منتخب کریں (11th/12th کے طلبہ 5 مضامین منتخب کریں)۔\n4. صاف پاسپورٹ سائز تصویر اپ لوڈ کریں اور فارم جمع کریں۔`
        : lang === "roman"
          ? `📝 **Student Registration Kaise Karein:**\n1. Niche **Student Registration Form** open karein.\n2. Student name, Father/Mother name, DOB, Mobile number, aur Address bharein.\n3. Apni Class aur Transport select karein (11th/12th students 5 subjects choose karein).\n4. Clear passport photo upload karke submit karein — approve hote hi aapka Digital ID Card ready ho jayega!`
          : `📝 **How to Complete Student Registration:**\n${SCHOOL_KNOWLEDGE.registrationSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;

    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["register", "student_id"]),
      intent: "public_registration_help",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  if (/\b(id\s*card|digital\s*id|correction|آئی ڈی کارڈ)\b/i.test(cleanMsg)) {
    const reply =
      lang === "ur"
        ? `🪪 **ڈیجیٹل آئی ڈی کارڈ ڈاؤن لوڈ کرنے کا طریقہ:**\n1. My Digital ID Card صفحہ کھولیں۔\n2. اپنا رجسٹرڈ موبائل نمبر اور تاریخِ پیدائش درج کریں۔\n3. اپنا آفیشل EMPHSS آئی ڈی کارڈ دیکھیں اور ڈاؤن لوڈ کریں۔`
        : lang === "roman"
          ? `🪪 **Digital ID Card Kaise Download Karein:**\n1. Niche **My Digital ID Card** open karein.\n2. Apna registered Mobile Number aur Date of Birth enter karein.\n3. Aapka official EMPHSS ID Card open ho jayega jise aap download kar sakte hain ya correction request bhej sakte hain.`
          : `🪪 **How to Download Your Digital ID Card:**\n${SCHOOL_KNOWLEDGE.idCardSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;

    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["student_id"]),
      intent: "public_id_card_help",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  if (/\b(result|results|marks\s*card|hall\s*of\s*fame|topper|رزلٹ|مارکس کارڈ)\b/i.test(cleanMsg)) {
    const reply =
      lang === "ur"
        ? `🏆 **امتحانی نتائج اور مارکس کارڈ:**\nآپ **Exam Results** صفحے پر اپنا رول نمبر یا ریفرنس آئی ڈی درج کر کے آفیشل مارکس کارڈ دیکھ اور ڈاؤن لوڈ کر سکتے ہیں۔ اسکول کے ٹاپرز دیکھنے کے لیے **Hall of Fame** کھولیں۔`
        : lang === "roman"
          ? `🏆 **Exam Results & Marks Card:**\nAap **Exam Results** page par apna Reference ID ya details daal kar apna official Royal Marks Card dekh aur download kar sakte hain. School toppers dekhne ke liye **Hall of Fame** open karein!`
          : `🏆 **Exam Results & Hall of Fame:**\nOpen **Exam Results** to view and download your official EMPHSS Royal Marks Card, or visit the **Hall of Fame** to celebrate our school toppers.`;

    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["results", "hall_of_fame"]),
      intent: "public_results_help",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  if (/\b(contact|phone|call|timing|time|hours|principal|رابطہ|فون|وقت|ٹائمنگ)\b/i.test(cleanMsg)) {
    const contactLines = SCHOOL_KNOWLEDGE.contacts
      .map((c) => `• ${c.role} (${c.name}): ${c.phone}`)
      .join("\n");
    const reply =
      lang === "ur"
        ? `📞 **EMPHSS باؤلی آفیشل رابطہ اور اوقات:**\n• اوقات: پیر تا ہفتہ، صبح 9:00 بجے تا دوپہر 2:00 بجے\n${contactLines}`
        : lang === "roman"
          ? `📞 **EMPHSS Bawli Official Contacts & Timings:**\n• Office Hours: ${SCHOOL_KNOWLEDGE.timings}\n${contactLines}`
          : `📞 **EMPHSS Bawli Official Contacts & Timings:**\n• Office Hours: ${SCHOOL_KNOWLEDGE.timings}\n${contactLines}`;

    return {
      reply,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["principal_desk"]),
      intent: "public_contacts_timings",
      wasBlocked: false,
      usedLlm: false,
    };
  }

  // 4. GEMINI FREE TIER FOR COMPLEX / TEACHING / MULTILINGUAL QUERIES (Zero PII sent!)
  const sanitizedContext = [
    `School: ${SCHOOL_KNOWLEDGE.schoolName}`,
    `Classes: ${SCHOOL_KNOWLEDGE.classes}`,
    `Session: ${(await getCachedPublicSettings()).currentSession}`,
    `Timings: ${SCHOOL_KNOWLEDGE.timings}`,
    `Online Registration Process (100% Online on /register — NEVER tell users to visit school for a paper form): ${SCHOOL_KNOWLEDGE.registrationSteps.join(" ")}`,
    `Digital ID Card Process (/student): ${SCHOOL_KNOWLEDGE.idCardSteps.join(" ")}`,
    `Current Page User Is Viewing: ${currentPath}`,
    `User Role: ${identity.role}`,
    identity.role === "teacher"
      ? `Teacher may ask for lesson plans, question papers, worksheets, classroom activities, and award roll guidance.`
      : `Provide concise EMPHSS online portal guidance and brief school-level study definitions only.`,
  ].join("\n");

  const llm = await callGeminiFreeTier({
    role: identity.role,
    language: lang,
    userMessage: cleanMsg,
    sanitizedContext,
    history,
    modelName,
  });

  if (llm.text) {
    return {
      reply: llm.text,
      language: lang,
      navLinks: getAllowedNavLinks(identity.role, ["notices", "results", "student_id"]),
      intent: "llm_assisted",
      wasBlocked: false,
      usedLlm: true,
    };
  }

  // 5. Graceful Role-Aware ₹0 Fallback
  const fallbackReply = isStaffUser
    ? lang === "ur"
      ? "آپ مجھ سے کل طلبہ کی تعداد، کسی بھی طالب علم کا نام (مثلاً 'Nusrat')، زیر التوا چھٹیاں، مالیاتی رپورٹ، یا تازہ ترین نوٹس کے بارے میں پوچھ سکتے ہیں۔"
      : lang === "roman"
        ? "Aap mujhse Total Students, kisi bhi student ka naam (jaise 'Nusrat' ya 'Alishba'), Pending Leaves, Financial Report, ya Latest Notices pooch sakte hain."
        : "You can ask me for Total Students, search any student by name (e.g., 'Nusrat'), Pending Leaves, Financial Reports, or Latest Notices."
    : lang === "ur"
      ? "میں EMPHSS اسکول اسسٹنٹ ہوں! آپ مجھ سے رجسٹریشن، ڈیجیٹل آئی ڈی کارڈ، ڈیٹ شیٹ، نوٹس بورڈ، آنے والی تعطیلات، امتحانی نتائج، یا اسکول کے اوقات اور رابطہ نمبرز کے بارے میں پوچھ سکتے ہیں۔"
      : lang === "roman"
        ? "Main EMPHSS School Assistant hoon! Aap mujhse Student Registration, Digital ID Card, Date Sheet, Notices, Next Holiday, Exam Results, ya School Timings & Contacts ke baare mein pooch sakte hain."
        : "I am the EMPHSS School Assistant! You can ask me about Student Registration, Digital ID Cards, Exam Date Sheets, School Notices, Next Holiday, Exam Results, or Official Contacts & Timings.";

  return {
    reply: fallbackReply,
    language: lang,
    navLinks: getAllowedNavLinks(
      identity.role,
      isStaffUser
        ? identity.role === "admin"
          ? ["admin_overview", "admin_students", "admin_finance"]
          : ["teacher_dashboard"]
        : ["notices", "register", "student_id", "results"]
    ),
    intent: "fallback_help",
    wasBlocked: false,
    usedLlm: false,
  };
}
