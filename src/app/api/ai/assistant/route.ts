import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER, TRANSPORT_ROUTES } from "@/lib/constants";
import { getUpcomingAutoHolidays } from "@/lib/holidays";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";

interface ActionLink {
  label: string;
  href: string;
}

type ReplyLang = "en" | "roman" | "ur";

function detectReplyLanguage(raw: string): ReplyLang {
  // 1. Explicit request for Urdu or Urdu script
  if (
    /[\u0600-\u06FF]/.test(raw) ||
    /\b(in urdu|urdu mein|urdu me|urdu mai|urdu)\b/i.test(raw) ||
    /उर्दू/.test(raw)
  ) {
    return "ur";
  }

  // 2. Hindi Devanagari or Roman English / Hinglish conversational markers
  if (
    /[\u0900-\u097F]/.test(raw) ||
    /\b(kya|kab|kaise|kitne|kitna|kahan|kon|kaun|mein|mai|hai|hain|ho|tha|ka|ki|ke|ko|se|par|pe|bache|bacho|bachon|chhutti|chutti|mera|meri|apna|apni|batao|bataiye|karun|karu|milega|gaadi|gadi|aur|abhi|paper|wala|wale)\b/i.test(
      raw
    )
  ) {
    return "roman";
  }

  // 3. Default to clean English
  return "en";
}

function pick(
  lang: ReplyLang,
  variants: { en: string; roman: string; ur: string }
): string {
  return variants[lang];
}

// Normalizes Devanagari Hindi + Urdu + Roman English variations into a unified searchable string
function normalizeQuery(raw: string): string {
  let q = raw.toLowerCase().trim();

  const scriptMap: [RegExp, string][] = [
    [/कफायत|किफायत|कफ़ायत|کفایت/g, "kafayat"],
    [/खालिद|ख़ालिद|خالد/g, "khalid"],
    [/आकिब|आक़िब|عاقب/g, "aqib"],
    [/नफीस|नफ़ीस|نفیس/g, "nafees"],
    [/प्रिंसिपल|प्रधानाचार्य|پرنسپل/g, "principal"],
    [/अकाउंटेंट|फीस|फ़ीस|فیس|اکاؤنٹنٹ/g, "accountant fee"],
    [/रिकॉर्ड|ریکارڈ/g, "record"],
    [/नंबर|नम्बर|फोन|फ़ोन|कांटेक्ट|मोबाइल|نمبر|فون|موبائل/g, "number phone"],
    [/छुट्टी|छुट्टियां|हॉलिडे|बंद|چھٹی|تعطیل/g, "chhutti holiday"],
    [/पेपर|एग्जाम|इम्तिहान|परीक्षा|टेस्ट|डेटशीट|डेट शीट|پیپر|امتحان|ڈیٹ شیٹ/g, "paper exam datesheet"],
    [/यू\s*3|यू\s*थ्री|u\s*3|u-3|यूनिट|یو\s*3/g, "u3 exam paper"],
    [/टी\s*1|टी\s*वन|t\s*1/g, "t1 exam"],
    [/टी\s*2|टी\s*टू|t\s*2/g, "t2 exam"],
    [/नोटिस|अनाउंसमेंट|खबर|अपडेट|نوٹس/g, "notice"],
    [/आईडी\s*कार्ड|पहचान\s*पत्र|कार्ड|آئی ڈی کارڈ|کارڈ/g, "id card"],
    [/डाउनलोड|प्रिंट|ڈاؤن لوڈ/g, "download"],
    [/फॉर्म|फ़ॉर्म|रजिस्टर|रजिस्ट्रेशन|अकाउंट|एडमिशन|فارم|رجسٹریشن| داخلہ/g, "form register account"],
    [/पेंडिंग|रुका|अप्रूव|अप्रूवल|वेरीफाई|پینڈنگ|منظور/g, "pending approve"],
    [/अवार्ड\s*रोल|अवॉर्ड\s*रोल|मार्क्स|नंबर\s*लिस्ट|रिजल्ट|ایوارڈ رول|مارکس|رزلٹ/g, "award roll marks"],
    [/कितने|काउंट|टोटल|संख्या|स्ट्रेंथ|کتنے|تعداد/g, "kitne count total"],
    [/बच्चे|बच्चों|स्टूडेंट|स्टूडेंट्स|छात्र|بچے|طلبا|سٹوڈنٹ/g, "bache students"],
    [/टीचर|टीचर्स|अध्यापक|फैकल्टी|स्टाफ|ٹیچر|اساتذہ/g, "teacher faculty"],
    [/क्लास|कक्षा|जमात|کلاس|جماعت/g, "class"],
    [/मेरी|माय|अपनी|میری/g, "meri my"],
    [/गाड़ी|गाड़ियों|बस|वैन|ट्रांसपोर्ट|रूट|گاڑی|ٹرانسپورٹ|روٹ/g, "gaadi transport route"],
    [/बठिया|बठियां|بٹھیاں/g, "bhatian"],
    [/दुदासन|दोदासन|دوداسن/g, "dodasan"],
    [/साज|ساج/g, "saj"],
    [/बदाकन्ना|بداکنہ/g, "badakanna"],
    [/महाराजपुरा|مہاراج پورہ/g, "maharajpura"],
    [/लाह|ला|لاہ/g, "lah"],
    [/गंदी|गाली|बकवास|पागल|बेवकूफ|गधा|कुत्ता|कमीना|हरामी|साला|साले|चूतिया|گالی|بکواس|پاگل|بیوقوف/g, "vulgar_abuse"],
    [/प्यार|इश्क|गर्लफ्रेंड|बॉयफ्रेंड|शादी|किस|सेक्स|हॉट|क्रश|जानू|बेबी|डार्लिंग|پیار|عشق|شادی/g, "vulgar_romance"],
    [/जोक|चुटकुला|शायरी|गाना|मूवी|फिल्म|क्रिकेट|पबजी|फ्री फायर|गेम|इंस्टा|रील|टिकटोक|खाना खाया|क्या हाल|फालतू|टाइमपास|لطیفہ|شاعری|گانا|فلم|کرکٹ|گیم|فالتو/g, "faltu_timepass"],
    [/रोल\s*नंबर|रोल\s*नम्बर|رول نمبر/g, "roll number"],
    [/नर्सरी|نرسری/g, "nursery"],
    [/एलकेजी|ایل کے جی/g, "lkg"],
    [/यूकेजी|یو کے جی/g, "ukg"],
    [/फर्स्ट|पहली|پہلی|1st/g, "1st"],
    [/सेकंड|दूसरी|دوسری|2nd/g, "2nd"],
    [/थर्ड|तीसरी|تیسری|3rd/g, "3rd"],
    [/फोर्थ|चौथी|چوتھی|4th/g, "4th"],
    [/फिफ्थ|पांचवी|पाँचवीं|پانچویں|5th/g, "5th"],
    [/सिक्स्थ|छठी|چھٹی|6th/g, "6th"],
    [/सेवंथ|सातवीं|ساتویں|7th/g, "7th"],
    [/एट्थ|आठवीं|آٹھویں|8th/g, "8th"],
    [/नाइंथ|नौवीं|نویں|9th/g, "9th"],
    [/टेंथ|दसवीं|دسویں|10th/g, "10th"],
    [/इलेवंथ|ग्यारहवीं|گیارہویں|11th/g, "11th"],
    [/ट्वेल्थ|बारहवीं|بارہویں|12th/g, "12th"],
  ];

  for (const [pattern, replacement] of scriptMap) {
    q = q.replace(pattern, ` ${replacement} `);
  }

  return q.replace(/\s+/g, " ").trim();
}

function detectClassInQuery(norm: string): string | null {
  const aliases: [RegExp, string][] = [
    [/\bnursery\b/, "Nursery"],
    [/\blkg\b/, "LKG"],
    [/\bukg\b/, "UKG"],
    [/\b(1st|first|class 1)\b/, "1st"],
    [/\b(2nd|second|class 2)\b/, "2nd"],
    [/\b(3rd|third|class 3)\b/, "3rd"],
    [/\b(4th|fourth|class 4)\b/, "4th"],
    [/\b(5th|fifth|class 5)\b/, "5th"],
    [/\b(6th|sixth|class 6)\b/, "6th"],
    [/\b(7th|seventh|class 7)\b/, "7th"],
    [/\b(8th|eighth|class 8)\b/, "8th"],
    [/\b(9th|ninth|class 9)\b/, "9th"],
    [/\b(10th|tenth|class 10)\b/, "10th"],
    [/\b(11th|eleventh|class 11)\b/, "11th"],
    [/\b(12th|twelfth|class 12)\b/, "12th"],
  ];
  for (const [regex, cls] of aliases) {
    if (regex.test(norm)) return cls;
  }
  return null;
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`ai-assistant:${ip}`, 45, 60_000);
  if (!rl.allowed) {
    return privateJson(
      {
        error: "Too many questions in a short time. Please wait a few seconds.",
      },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const rawQuestion =
      typeof body.question === "string" ? body.question.trim() : "";
    if (!rawQuestion || rawQuestion.length > 400) {
      return privateJson(
        { error: "Please enter a valid question." },
        { status: 400 }
      );
    }

    const lang = detectReplyLanguage(rawQuestion);
    const norm = normalizeQuery(rawQuestion);

    // =========================================================================
    // 0. STRICT SCHOOL DISCIPLINE & ANTI-MISBEHAVIOR GUARD
    // =========================================================================
    const isVulgarOrDisrespectful =
      /\b(vulgar_abuse|vulgar_romance|gandi|gali|pagal|bewakoof|gadha|kutta|kamina|harami|sala|saala|saale|chutiya|bc|mc|bsdk|fuck|fucking|shit|bitch|bastard|asshole|dick|pussy|porn|nude|sex|sexy|kiss|girlfriend|boyfriend|gf|bf|crush|i love you|love you|darling|jaanu|shadi karoge|marry me|idiot|stupid|nonsense)\b/i.test(
        norm
      );

    if (isVulgarOrDisrespectful) {
      return privateJson({
        reply: pick(lang, {
          en: "⚠️ DISCIPLINE WARNING: This is the official educational portal of EMPHSS Bawli, not a casual chat room. Writing inappropriate or disrespectful language reflects poorly on your character and upbringing as a student. Every activity on this portal is monitored by the School Administration and Principal Mr. Kafayat Hussain. Maintain strict discipline and focus on your studies!",
          roman:
            "⚠️ SHARM KARO — DISCIPLINE WARNING: Ye EMPHSS Bawli ka Official Educational Portal hai, koi sadak-chhaap timepass chat box nahi! Ek talib-e-ilm (student) ho kar aisi behuda aur gair-akhlaqi baat likhte huye aapko apne walidain (parents) aur apne ustad (teachers) ki mehnat par sharm aani chahiye. Aapke alfaaz aapki tarbiyat aur aapke kirdar (character) ka aaina hain. Yaad rakhein — is portal ki har activity School Administration aur Principal Mr. Kafayat Hussain Sir ki nigrani mein hai. Apne kirdar ko sudharein aur sirf padhai ya school se jude sawal puchhein!",
          ur: "⚠️ تنبیہ (ڈسپلن وارننگ): یہ ای ایم پی ایچ ایس ایس باولی کا آفیشل تعلیمی پورٹل ہے، کوئی تفریحی چیٹ باکس نہیں! ایک طالب علم ہو کر ایسی غیر اخلاقی بات لکھتے ہوئے آپ کو اپنے والدین اور اساتذہ کی محنت پر شرم آنی چاہیے۔ یاد رکھیں کہ اس پورٹل کی ہر سرگرمی اسکول انتظامیہ اور پرنسپل جناب کفایت حسین صاحب کی نگرانی میں ہے۔ اپنے کردار کو درست کریں اور صرف پڑھائی یا اسکول سے متعلق سوالات پوچھیں!",
        }),
        mode: "student",
      });
    }

    const isFaltuTimepass =
      /\b(faltu_timepass|joke|chutkula|shayari|song|gaana|movie|film|cricket|ipl|virat|rohit|dhoni|babar|pubg|free\s*fire|bgmi|tiktok|reel|reels|instagram|insta|meme|khana khaya|kya kar rahe|dost banoge|timepass|faltu|bakwas|bored)\b/i.test(
        norm
      );

    if (isFaltuTimepass) {
      return privateJson({
        reply: pick(lang, {
          en: "⚠️ ATTENTION: This is the official Academic Portal of EMPHSS Bawli, not a place for off-topic or timepass questions. Your parents and teachers work hard for your education — use your valuable time wisely for your studies and future. Please ask only about school exams, holidays, official contacts, Student Form registration, or your ID Card.",
          roman:
            "⚠️ DHYAN DEIN: Ye EMPHSS Bawli ka Academic Portal hai, faltu sawalon ya timepass ki jagah nahi! Aapke walidain (parents) badi mehnat aur umeed ke saath aapko school padhne bhejte hain — apna qeemti waqt faltu baaton mein barbad karne ke bajaye apni talim (education) aur mustaqbil (future) par lagayein. Yahan sirf school exams, holidays, official contacts, Student Form, ya ID Card ke baare mein sawal puchhein.",
          ur: "⚠️ توجہ فرمائیں: یہ ای ایم پی ایچ ایس ایس باولی کا تعلیمی پورٹل ہے، فالتو سوالات یا وقت ضائع کرنے کی جگہ نہیں! آپ کے والدین بڑی محنت سے آپ کو اسکول پڑھنے بھیجتے ہیں، اپنا قیمتی وقت فالتو باتوں میں ضائع کرنے کے بجائے اپنی تعلیم اور مستقبل پر لگائیں۔ یہاں صرف امتحانات، تعطیلات، آفیشل نمبرز، اسٹوڈنٹ فارم یا آئی ڈی کارڈ کے بارے میں سوال پوچھیں۔",
        }),
        mode: "student",
      });
    }

    // Server-side cryptographic role verification (Never trust client role!)
    const session = await getSession();
    const authz = session ? await getAuthorizedTeacher(session) : null;
    const isFacultyOrAdmin =
      session?.role === "admin" ||
      (session?.role === "teacher" && Boolean(authz?.teacher));

    const now = new Date();
    const [settings, activeNotices] = await Promise.all([
      prisma.schoolSettings.findUnique({ where: { id: "main" } }),
      prisma.notice.findMany({
        where: {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 8,
      }),
    ]);

    const autoHolidays = getUpcomingAutoHolidays();
    const currentSession = settings?.currentSession ?? "2026-27";
    const registrationOpen = settings?.registrationOpen ?? true;

    // =========================================================================
    // 1. FACULTY / ADMIN ADVANCED QUERIES (Strictly Blocked for Students!)
    // =========================================================================
    const isAskingInternalStats =
      /\b(award roll|pending|approve|kitne|how many|count|total|strength|enroll|enrolled)\b/.test(
        norm
      ) &&
      /\b(bache|students|student|class|pending|award roll|gaadi|transport|route|nursery|lkg|ukg|1st|2nd|3rd|4th|5th|6th|7th|8th|9th|10th|11th|12th)\b/.test(
        norm
      );

    if (isAskingInternalStats && !isFacultyOrAdmin) {
      return privateJson({
        reply: pick(lang, {
          en: "Internal school records (class-wise student counts, pending approvals, and Award Roll data) are restricted to authorized EMPHSS Faculty and Administration. Students can ask about exam schedules, school holidays, official phone numbers, Student Form registration, or ID Card download.",
          roman:
            "Ye internal school record (class-wise student count, pending approvals, aur Award Roll details) sirf authorized EMPHSS Teachers aur Admin ke liye locked hai. Students school exams, chhutti (holidays), Principal Sir / Khalid Sir / Aqib Sir ke numbers, Student Form filling, aur ID Card download ke baare mein puch sakte hain!",
          ur: "یہ اندرونی اسکول ریکارڈ (کلاس میں طلبا کی تعداد، پینڈنگ اپروولز اور ایوارڈ رول) صرف مجاز اساتذہ اور ایڈمن کے لیے مخصوص ہے۔ طلبا صرف امتحانات، چھٹیوں، آفیشل فون نمبرز، اسٹوڈنٹ فارم اور آئی ڈی کارڈ ڈاؤن لوڈ کے بارے میں پوچھ سکتے ہیں۔",
        }),
        mode: "student",
        links: [
          { label: "Fill Student Form", href: "/register" },
          { label: "Download My ID Card", href: "/student" },
        ],
      });
    }

    if (isFacultyOrAdmin) {
      const myTeacher = authz?.teacher ?? null;
      const myFormClass = myTeacher?.formTeacherClass ?? null;
      const askedClass = detectClassInQuery(norm);
      const targetClass = askedClass || myFormClass;

      // A. Award Roll Questions (Teachers & Admin)
      if (/\b(award roll|marks)\b/.test(norm)) {
        if (!targetClass) {
          const allRolls = await prisma.awardRoll.findMany({
            where: { session: currentSession },
            select: { className: true, examName: true },
          });
          const rollSummary =
            allRolls.length > 0
              ? allRolls
                  .map((r) => `Class ${r.className} (${r.examName})`)
                  .join(", ")
              : pick(lang, {
                  en: "No Award Roll drafts saved yet",
                  roman: "Abhi tak kisi class ka Award Roll draft save nahi hua hai",
                  ur: "ابھی تک کسی کلاس کا ایوارڈ رول محفوظ نہیں ہوا ہے",
                });

          return privateJson({
            reply: pick(lang, {
              en: `Award Roll Summary (Session ${currentSession}): ${rollSummary}. Students in every Award Roll are automatically sorted by Class Roll Number (1, 2, 3...). Ask about a specific class (e.g., "Class 4th Award Roll") or open the Award Roll tab.`,
              roman: `Award Roll Update (Session ${currentSession}): ${rollSummary}. Award Roll mein sabhi bache unke Class Roll Number (1, 2, 3...) ke hisaab se arrange hote hain. Aap kisi bhi class ka naam bol kar puch sakte hain ya Award Roll tab khol sakte hain.`,
              ur: `ایوارڈ رول اپڈیٹ (سیشن ${currentSession}): ${rollSummary}۔ ایوارڈ رول میں تمام طلبا ان کے کلاس رول نمبر (1، 2، 3...) کے مطابق ترتیب دیے جاتے ہیں۔`,
            }),
            mode: "faculty",
            links: [{ label: "Open Award Roll", href: "/teacher/dashboard" }],
          });
        }

        const [rolls, activeClassCount] = await Promise.all([
          prisma.awardRoll.findMany({
            where: { className: targetClass, session: currentSession },
          }),
          prisma.student.count({
            where: { currentClass: targetClass, status: "Active" },
          }),
        ]);

        if (rolls.length === 0) {
          return privateJson({
            reply: pick(lang, {
              en: `Class ${targetClass} currently has ${activeClassCount} Active student(s) (sorted by Roll No.), and no Award Roll draft has been saved yet for Session ${currentSession}. Open the "Award Roll" tab to enter marks for T1, T2, Half Yearly, or Annual exams.`,
              roman: `Class ${targetClass} mein is waqt ${activeClassCount} Active student(s) hain (Roll Number ke hisaab se arranged), lekin Session ${currentSession} ke liye abhi koi Award Roll draft save nahi kiya gaya hai. Aap "Award Roll" tab mein jaakar marks save ya print kar sakte hain.`,
              ur: `کلاس ${targetClass} میں اس وقت ${activeClassCount} منظور شدہ طلبا ہیں، لیکن سیشن ${currentSession} کے لیے ابھی تک کوئی ایوارڈ رول ڈرافٹ محفوظ نہیں کیا گیا ہے۔`,
            }),
            mode: "faculty",
            links: [{ label: "Open Award Roll", href: "/teacher/dashboard" }],
          });
        }

        const examNames = rolls.map((r) => r.examName).join(", ");
        return privateJson({
          reply: pick(lang, {
            en: `Class ${targetClass} Award Roll Status: ${activeClassCount} Active student(s) enrolled (ordered by Class Roll No.), with saved Award Roll records for [${examNames}].`,
            roman: `Class ${targetClass} Award Roll Status: Is class mein ${activeClassCount} Active student(s) enrolled hain (Roll No. ke hisaab se arranged) aur [${examNames}] exam(s) ka Award Roll record saved hai.`,
            ur: `کلاس ${targetClass} ایوارڈ رول اسٹیٹس: اس کلاس میں ${activeClassCount} طلبا ہیں اور [${examNames}] امتحانات کا ایوارڈ رول ریکارڈ محفوظ ہے۔`,
          }),
          mode: "faculty",
          links: [{ label: "Open Award Roll", href: "/teacher/dashboard" }],
        });
      }

      // B. Pending Students Questions (Teachers & Admin)
      if (/\b(pending|approve|approval|approvals)\b/.test(norm)) {
        const [allPending, myClassPending] = await Promise.all([
          prisma.student.findMany({
            where: { status: "Pending" },
            select: {
              studentName: true,
              referenceId: true,
              rollNumber: true,
              currentClass: true,
            },
            orderBy: { createdAt: "desc" },
          }),
          targetClass
            ? prisma.student.findMany({
                where: { status: "Pending", currentClass: targetClass },
                select: {
                  studentName: true,
                  referenceId: true,
                  rollNumber: true,
                },
                orderBy: { rollNumber: "asc" },
              })
            : Promise.resolve([]),
        ]);

        if (targetClass) {
          const names =
            myClassPending.length > 0
              ? myClassPending
                  .slice(0, 5)
                  .map(
                    (s) =>
                      `Roll ${s.rollNumber}: ${s.studentName} (${s.referenceId})`
                  )
                  .join(", ")
              : "None";

          return privateJson({
            reply: pick(lang, {
              en: `Class ${targetClass} currently has ${myClassPending.length} student(s) pending approval (${names}). Total pending across the school: ${allPending.length}.`,
              roman: `Class ${targetClass} mein is waqt ${myClassPending.length} student(s) Pending Approval mein hain (${names}). Poore school mein total ${allPending.length} student(s) pending hain.`,
              ur: `کلاس ${targetClass} میں اس وقت ${myClassPending.length} طلبا پینڈنگ اپروول میں ہیں (${names})۔ پورے اسکول میں کل ${allPending.length} طلبا پینڈنگ ہیں۔`,
            }),
            mode: "faculty",
            links: [
              { label: "Open Pending Approvals", href: "/teacher/dashboard" },
            ],
          });
        }

        return privateJson({
          reply: pick(lang, {
            en: `There are currently ${allPending.length} student(s) pending approval across the school. You can also ask for a specific class (e.g., "How many pending students in Class 4th?").`,
            roman: `Poore school mein is waqt total ${allPending.length} student(s) Pending Approval mein hain. Aap kisi specific class ka naam le kar bhi puch sakte hain (jaise "4th class mein kitne bache pending hain?").`,
            ur: `پورے اسکول میں اس وقت کل ${allPending.length} طلبا پینڈنگ اپروول میں ہیں۔`,
          }),
          mode: "faculty",
          links: [
            {
              label: "View Pending Students",
              href: "/admin/students?status=Pending",
            },
          ],
        });
      }

      // C. Transport / Van Route Count Questions for Faculty & Admin
      if (
        /\b(gaadi|transport|route|routes|bhatian|dodasan|saj|badakanna|maharajpura|lah)\b/.test(
          norm
        ) &&
        /\b(kitne|how many|count|counts|total|bache|students)\b/.test(norm)
      ) {
        const transportStudents = await prisma.student.findMany({
          where: { status: "Active", transportMode: "School Transport" },
          select: { vehicleRoute: true },
        });
        const countsByRoute = new Map<string, number>();
        for (const s of transportStudents) {
          const key = (s.vehicleRoute || "").trim().toUpperCase();
          countsByRoute.set(key, (countsByRoute.get(key) ?? 0) + 1);
        }

        const routeBreakdown = TRANSPORT_ROUTES.map(
          (r) => `${r}: ${countsByRoute.get(r.toUpperCase()) ?? 0}`
        ).join(", ");

        return privateJson({
          reply: pick(lang, {
            en: `Total Active School Transport students: ${transportStudents.length}. Route-wise breakdown: ${routeBreakdown}.`,
            roman: `School Transport par is waqt total ${transportStudents.length} Active student(s) aate hain. Route-wise breakdown: ${routeBreakdown}.`,
            ur: `اسکول ٹرانسپورٹ پر اس وقت کل ${transportStudents.length} طلبا آتے ہیں۔ روٹ کے مطابق تعداد: ${routeBreakdown}۔`,
          }),
          mode: "faculty",
          links: [
            {
              label: "View Transport Students",
              href: "/admin/students?transport=School%20Transport",
            },
          ],
        });
      }

      // D. Class-Wise Enrollment
      if (
        askedClass ||
        /\b(kitne|how many|count|total|strength|enroll|enrolled|meri|my)\b/.test(
          norm
        )
      ) {
        if (targetClass) {
          const [activeCount, pendingCount] = await Promise.all([
            prisma.student.count({
              where: { currentClass: targetClass, status: "Active" },
            }),
            prisma.student.count({
              where: { currentClass: targetClass, status: "Pending" },
            }),
          ]);
          const totalInClass = activeCount + pendingCount;
          return privateJson({
            reply: pick(lang, {
              en: `Class ${targetClass} Enrollment: ${totalInClass} total student(s) submitted (${activeCount} Active/Approved, ${pendingCount} Pending Approval).`,
              roman: `Class ${targetClass} mein abhi tak total ${totalInClass} student(s) ne form bhara hai — jinmein se ${activeCount} Active (Approved) hain aur ${pendingCount} Pending Approval mein hain.`,
              ur: `کلاس ${targetClass} میں اب تک کل ${totalInClass} طلبا نے فارم بھرا ہے، جن میں سے ${activeCount} منظور شدہ (Active) ہیں اور ${pendingCount} پینڈنگ اپروول میں ہیں۔`,
            }),
            mode: "faculty",
            links: [
              {
                label: `View Class ${targetClass} Students`,
                href:
                  session?.role === "admin"
                    ? `/admin/students?class=${encodeURIComponent(targetClass)}`
                    : "/teacher/dashboard",
              },
            ],
          });
        }

        const [activeAll, pendingAll, teacherTotal] = await Promise.all([
          prisma.student.findMany({
            where: { status: "Active" },
            select: { currentClass: true },
          }),
          prisma.student.count({ where: { status: "Pending" } }),
          prisma.teacher.count({ where: { isActive: true } }),
        ]);

        const nonZeroClasses = CLASS_ORDER.map((c) => ({
          c,
          n: activeAll.filter((s) => s.currentClass === c).length,
        }))
          .filter((x) => x.n > 0)
          .map((x) => `${x.c}: ${x.n}`)
          .join(", ");

        return privateJson({
          reply: pick(lang, {
            en: `EMPHSS Portal Live Summary: ${activeAll.length} Active students, ${pendingAll} Pending students, and ${teacherTotal} Active Teachers.${
              nonZeroClasses ? ` Class breakdown: ${nonZeroClasses}.` : ""
            }`,
            roman: `EMPHSS Portal par is waqt total ${activeAll.length} Active students, ${pendingAll} Pending students, aur ${teacherTotal} Active Teachers registered hain.${
              nonZeroClasses ? ` Class-wise Active students: ${nonZeroClasses}.` : ""
            }`,
            ur: `ای ایم پی ایچ ایس ایس پورٹل پر اس وقت کل ${activeAll.length} منظور شدہ طلبا، ${pendingAll} پینڈنگ طلبا اور ${teacherTotal} اساتذہ رجسٹرڈ ہیں۔`,
          }),
          mode: "faculty",
        });
      }
    }

    // =========================================================================
    // 2. PUBLIC / STUDENT & GENERAL SCHOOL HELP QUERIES
    // =========================================================================

    // A. Contact Numbers (Principal Kafayat Sir, Khalid Sir, Aqib Sir)
    if (/\b(kafayat|principal)\b/.test(norm)) {
      return privateJson({
        reply: pick(lang, {
          en: "Principal of EMPHSS Bawli, Mr. Kafayat Hussain's official mobile number is +91 9103214843. Tap the button below to call directly.",
          roman:
            "EMPHSS Bawli ke Principal Mr. Kafayat Hussain Sir ka official mobile number +91 9103214843 hai. Aap neeche button par tap karke seedha call kar sakte hain.",
          ur: "ای ایم پی ایچ ایس ایس باولی کے پرنسپل جناب کفایت حسین صاحب کا آفیشل موبائل نمبر 9103214843 91+ ہے۔ آپ نیچے دیے گئے بٹن پر ٹیپ کر کے براہِ راست کال کر سکتے ہیں۔",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [
          {
            label: "Call Principal Sir (+91 9103214843)",
            href: "tel:+919103214843",
          },
        ],
      });
    }

    if (/\b(khalid|record)\b/.test(norm)) {
      return privateJson({
        reply: pick(lang, {
          en: "Record Section Incharge Mr. Khalid Latif Dar's official mobile number is +91 7006278350.",
          roman:
            "Record Section ke Incharge Mr. Khalid Latif Dar Sir ka official mobile number +91 7006278350 hai.",
          ur: "ریکارڈ سیکشن کے انچارج جناب خالد لطیف ڈار صاحب کا آفیشل موبائل نمبر 7006278350 91+ ہے۔",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [
          {
            label: "Call Khalid Sir (+91 7006278350)",
            href: "tel:+917006278350",
          },
        ],
      });
    }

    if (/\b(aqib|accountant|fee)\b/.test(norm)) {
      return privateJson({
        reply: pick(lang, {
          en: "Accountant (Fee Section) Mr. Aqib Abbas Bhatti's official mobile number is +91 9149636385.",
          roman:
            "Accountant (Fee Section) Mr. Aqib Abbas Bhatti Sir ka official mobile number +91 9149636385 hai.",
          ur: "اکاؤنٹنٹ (فیس سیکشن) جناب عاقب عباس بھٹی صاحب کا آفیشل موبائل نمبر 9149636385 91+ ہے۔",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [
          {
            label: "Call Aqib Sir (+91 9149636385)",
            href: "tel:+919149636385",
          },
        ],
      });
    }

    if (/\b(number|numbers|phone|contact|contacts|helpdesk|office)\b/.test(norm)) {
      return privateJson({
        reply: pick(lang, {
          en: "EMPHSS Bawli Official Contacts:\n• Principal (Mr. Kafayat Hussain): +91 9103214843\n• Accountant / Fee Section (Mr. Aqib Abbas Bhatti): +91 9149636385\n• Record Section (Mr. Khalid Latif Dar): +91 7006278350",
          roman:
            "EMPHSS Bawli Official Contacts:\n• Principal (Mr. Kafayat Hussain): +91 9103214843\n• Accountant / Fee Section (Mr. Aqib Abbas Bhatti): +91 9149636385\n• Record Section (Mr. Khalid Latif Dar): +91 7006278350",
          ur: "ای ایم پی ایچ ایس ایس باولی کے آفیشل رابطہ نمبرز:\n• پرنسپل (جناب کفایت حسین): 9103214843 91+\n• اکاؤنٹنٹ / فیس سیکشن (جناب عاقب عباس بھٹی): 9149636385 91+\n• ریکارڈ سیکشن (جناب خالد لطیف ڈار): 7006278350 91+",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [
          { label: "Call Principal Sir", href: "tel:+919103214843" },
          { label: "Call Khalid Sir", href: "tel:+917006278350" },
        ],
      });
    }

    // B. Exams / U3 / Papers / Date Sheet / Notices
    if (/\b(u3|t1|t2|paper|papers|exam|exams|datesheet|notice|notices)\b/.test(norm)) {
      const examNotices = activeNotices.filter((n) =>
        /\b(exam|paper|u3|u1|u2|t1|t2|test|date\s*sheet|annual|half\s*yearly)\b/i.test(
          `${n.title} ${n.content}`
        )
      );

      if (examNotices.length > 0) {
        const latest = examNotices[0];
        return privateJson({
          reply: `Digital Notice Board Update — "${latest.title}": ${latest.content}`,
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "View Notice Board", href: "/#notices" }],
        });
      }

      if (activeNotices.length > 0) {
        const latest = activeNotices[0];
        return privateJson({
          reply: pick(lang, {
            en: `There is no exam date sheet posted on the Digital Notice Board right now. Latest school notice: "${latest.title}" — ${latest.content}`,
            roman: `Abhi Digital Notice Board par U3 ya Exam Date Sheet ka koi naya notice nahi hai. Latest school notice hai — "${latest.title}": ${latest.content}`,
            ur: `اس وقت ڈیجیٹل نوٹس بورڈ پر امتحانات یا ڈیٹ شیٹ کا کوئی نیا نوٹس موجود نہیں ہے۔ تازہ ترین نوٹس: "${latest.title}" — ${latest.content}`,
          }),
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "Check Notice Board", href: "/#notices" }],
        });
      }

      return privateJson({
        reply: pick(lang, {
          en: "No official exam schedule or date sheet is currently published on the Digital Notice Board. As soon as the Principal or Administration posts an exam notice, it will appear on the Home Page Digital Notice Board.",
          roman:
            "Abhi Digital Notice Board par U3 papers ya Exam Date Sheet ka koi official notice publish nahi hua hai. Jaise hi Principal Sir exam schedule post karenge, wo Home Page ke Digital Notice Board par dikh jayega.",
          ur: "اس وقت ڈیجیٹل نوٹس بورڈ پر امتحانات یا ڈیٹ شیٹ کا کوئی آفیشل نوٹس شائع نہیں ہوا ہے۔ جیسے ہی پرنسپل صاحب امتحانی شیڈول جاری کریں گے، وہ ہوم پیج کے نوٹس بورڈ پر نظر آ جائے گا۔",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Open Digital Notice Board", href: "/#notices" }],
      });
    }

    // C. Holidays / Chhutti Questions
    if (/\b(chhutti|holiday|holidays|sunday)\b/.test(norm)) {
      const holidayNotices = activeNotices.filter((n) =>
        /\b(holiday|chhutti|closed|off|vacation|winter|summer)\b/i.test(
          `${n.title} ${n.content}`
        )
      );

      if (autoHolidays.length > 0) {
        const h = autoHolidays[0];
        const [y, m, d] = h.date.split("-");
        return privateJson({
          reply: pick(lang, {
            en: `Official School Holiday (${d}-${m}-${y}): "${h.title}" — ${h.description}`,
            roman: `Official Holiday Update (${d}-${m}-${y}): "${h.title}" — ${h.description}`,
            ur: `آفیشل اسکول تعطیل (${d}-${m}-${y}): "${h.title}" — ${h.description}`,
          }),
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "View Notice Board", href: "/#notices" }],
        });
      }

      if (holidayNotices.length > 0) {
        const n = holidayNotices[0];
        return privateJson({
          reply: `School Holiday Notice — "${n.title}": ${n.content}`,
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "View Notice Board", href: "/#notices" }],
        });
      }

      return privateJson({
        reply: pick(lang, {
          en: "There is no special holiday scheduled for today or tomorrow; the school is operating on regular timings. All official government and school holidays appear automatically on the Digital Notice Board.",
          roman:
            "Aaj ya kal koi special school chhutti (holiday) notice nahi hai; school apne regular timing par khula hai. Jab bhi koi Government Holiday ya school chhutti hogi, wo Digital Notice Board par automatically aa jayegi.",
          ur: "آج یا کل کوئی خصوصی تعطیل نہیں ہے، اسکول اپنے معمول کے اوقات پر کھلا ہے۔ جب بھی کوئی سرکاری یا اسکول کی چھٹی ہوگی، وہ ڈیجیٹل نوٹس بورڈ پر خودکار طور پر ظاہر ہو جائے گی۔",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Check Notice Board", href: "/#notices" }],
      });
    }

    // D. How to Fill Student Form / Create Account / Registration / ID Card
    if (/\b(form|register|registration|account|admission|id card|download)\b/.test(norm)) {
      const statusEn = registrationOpen
        ? "Online Student Registration is currently OPEN."
        : "Online Student Registration is currently CLOSED by Admin.";
      const statusRoman = registrationOpen
        ? "Online Student Registration is waqt OPEN hai!"
        : "Online Student Registration is waqt Admin ne CLOSED rakha hai.";
      const statusUr = registrationOpen
        ? "آن لائن اسٹوڈنٹ رجسٹریشن اس وقت کھلی (OPEN) ہے۔"
        : "آن لائن اسٹوڈنٹ رجسٹریشن اس وقت بند ہے۔";

      return privateJson({
        reply: pick(lang, {
          en: `${statusEn}\n1. To Register: Open "Student Form" (/register), upload a clear photo, select your Class & Class Roll Number, fill parent details, tick Parent Consent, and submit to receive your unique Student ID (e.g., EMPHSS-001).\n2. To Download ID Card: Open "My ID Card" (/student), enter your Student ID, DOB, Mobile Number, and Mother's Name. Once approved by your Class Form Teacher, download your Front & Back ID Card (PNG/PDF).`,
          roman: `${statusRoman}\n1. Form Bharne Ke Liye: "Student Form" (/register) kholein, photo upload karein, apni Class aur Class Roll Number select karein, details bhar kar submit karein — aapko turant unique Student ID (EMPHSS-001) mil jayegi.\n2. ID Card Download Ke Liye: "My ID Card" (/student) par apni Student ID, DOB, Mobile Number aur Mother's Name daalein. Form Teacher ke approve karte hi Front & Back ID Card download ho jayega.`,
          ur: `${statusUr}\n1. فارم بھرنے کے لیے: "Student Form" (/register) کھولیں، اپنی تصویر اپلوڈ کریں، اپنی کلاس اور کلاس رول نمبر منتخب کریں اور تفصیلات بھر کر سبمٹ کریں، آپ کو فوراً آپ کی اسٹوڈنٹ آئی ڈی (EMPHSS-001) مل جائے گی۔\n2. آئی ڈی کارڈ ڈاؤن لوڈ کرنے کے لیے: "My ID Card" (/student) پر جا کر اپنی اسٹوڈنٹ آئی ڈی، تاریخِ پیدائش، موبائل نمبر اور والدہ کا نام درج کریں۔ کلاس فارم ٹیچر کی منظوری کے بعد آپ فرنٹ اور بیک آئی ڈی کارڈ ڈاؤن لوڈ کر سکتے ہیں۔`,
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [
          { label: "Open Student Form", href: "/register" },
          { label: "Open My ID Card", href: "/student" },
        ],
      });
    }

    // E. Transport Routes Info (Public/Student)
    if (/\b(gaadi|transport|route|routes|bhatian|dodasan|saj|badakanna|maharajpura|lah)\b/.test(norm)) {
      const routesList = TRANSPORT_ROUTES.join(", ");
      return privateJson({
        reply: pick(lang, {
          en: `EMPHSS Bawli school transport operates on these official routes: ${routesList}. You can select 'School Transport' and choose your route while filling the Student Form.`,
          roman: `EMPHSS Bawli ki school transport gaadiyan in official routes par chalti hain: ${routesList}. Form bharte waqt aap 'School Transport' select karke apna route chunn sakte hain.`,
          ur: `ای ایم پی ایچ ایس ایس باولی کی اسکول گاڑیاں ان آفیشل روٹس پر چلتی ہیں: ${routesList}۔ فارم بھرتے وقت آپ اپنا روٹ منتخب کر سکتے ہیں۔`,
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Fill Student Form", href: "/register" }],
      });
    }

    // F. Developer Info
    if (/\b(nafees|developer|kisne banaya|who built|creator)\b/.test(norm)) {
      return privateJson({
        reply: pick(lang, {
          en: "The official EMPHSS Bawli Digital School Portal and EMPHSS AI were designed and built by Nafees Ahmed Bhatti.",
          roman:
            "EMPHSS Bawli ka ye official Digital School Portal aur EMPHSS AI Nafees Ahmed Bhatti ne design aur develop kiya hai.",
          ur: "ای ایم پی ایچ ایس ایس باولی کا یہ آفیشل ڈیجیٹل اسکول پورٹل اور ای ایم پی ایچ ایس ایس اے آئی نفیس احمد بھٹی نے ڈیزائن اور تیار کیا ہے۔",
        }),
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "About Developer", href: "/developer" }],
      });
    }

    // Default Response
    const defaultLinks: ActionLink[] = isFacultyOrAdmin
      ? [
          { label: "Teacher Dashboard", href: "/teacher/dashboard" },
          { label: "Digital Notice Board", href: "/#notices" },
        ]
      : [
          { label: "Fill Student Form", href: "/register" },
          { label: "Download My ID Card", href: "/student" },
        ];

    const isGreeting = /\b(hi|hello|salam|assalam|hey|namaste|good morning|good evening|help)\b/i.test(
      norm
    );

    return privateJson({
      reply: isFacultyOrAdmin
        ? pick(lang, {
            en: "I am EMPHSS AI (Faculty Assistant). You can ask me in English, Roman English, or Urdu about:\n• Class-wise student enrollment (e.g., 'How many students in Class 4th?')\n• Pending student approvals\n• Award Roll status\n• Transport route student counts",
            roman:
              "Main EMPHSS AI (Faculty Assistant) hoon! Aap mujhse English, Roman English, ya Urdu mein puch sakte hain:\n• '4th class mein kitne bache aa gaye hain?'\n• 'Meri class mein kitne bache pending hain?'\n• 'Award Roll ka kya status hai?'\n• 'Gaadiyon (Transport routes) par kitne bache aate hain?'",
            ur: "میں ای ایم پی ایچ ایس ایس اے آئی (فیکلٹی اسسٹنٹ) ہوں! آپ مجھ سے کلاس میں طلبا کی تعداد، پینڈنگ اپروولز، ایوارڈ رول اسٹیٹس یا ٹرانسپورٹ روٹس کے بارے میں پوچھ سکتے ہیں۔",
          })
        : isGreeting
        ? pick(lang, {
            en: "Welcome to EMPHSS AI! You can ask me in English, Roman English, or Urdu about:\n• Exam schedules & Digital Notice Board\n• Upcoming school holidays\n• Principal Sir, Khalid Sir & Aqib Sir contact numbers\n• How to fill the Student Form & select your Roll Number\n• How to download your Front & Back ID Card",
            roman:
              "Assalamu Alaikum! Main EMPHSS AI hoon. Aap mujhse school exams, chhutti (holidays), Principal Sir / Khalid Sir / Aqib Sir ke phone numbers, Student Form (Roll No. & ID), ya ID Card download karne ke baare mein puch sakte hain.",
            ur: "السلام علیکم! میں ای ایم پی ایچ ایس ایس اے آئی ہوں۔ آپ مجھ سے اسکول امتحانات، تعطیلات، پرنسپل صاحب یا آفس کے فون نمبرز، اسٹوڈنٹ فارم اور آئی ڈی کارڈ ڈاؤن لوڈ کرنے کے بارے میں پوچھ سکتے ہیں۔",
          })
        : pick(lang, {
            en: "⚠️ This question is not related to your studies or the EMPHSS School Portal. Please do not waste your valuable study time on unrelated questions — ask only about school exams, holidays, official contacts, Student Form registration, or downloading your ID Card.",
            roman:
              "⚠️ Ye sawal aapki padhai ya EMPHSS School Portal se juda hua nahi hai! Apna qeemti waqt gair-zaroori sawalon mein zaya na karein — yahan sirf school exams, chhutti (holidays), official phone numbers, Student Form, ya ID Card download ke baare mein puchhein.",
            ur: "⚠️ یہ سوال آپ کی پڑھائی یا ای ایم پی ایچ ایس ایس اسکول پورٹل سے متعلق نہیں ہے! اپنا قیمتی وقت غیر ضروری سوالات میں ضائع نہ کریں، یہاں صرف امتحانات، تعطیلات، آفیشل فون نمبرز، اسٹوڈنٹ فارم یا آئی ڈی کارڈ کے بارے میں سوال پوچھیں۔",
          }),
      mode: isFacultyOrAdmin ? "faculty" : "student",
      links: defaultLinks,
    });
  } catch (error) {
    console.error("AI Assistant error:", error);
    return privateJson(
      { error: "Unable to process your question right now." },
      { status: 500 }
    );
  }
}
