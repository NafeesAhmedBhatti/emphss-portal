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

// Normalizes Devanagari Hindi voice transcripts + Roman English variations into a unified searchable string
function normalizeQuery(raw: string): string {
  let q = raw.toLowerCase().trim();

  const hindiMap: [RegExp, string][] = [
    [/कफायत|किफायत|कफ़ायत/g, "kafayat"],
    [/खालिद|ख़ालिद/g, "khalid"],
    [/आकिब|आक़िब/g, "aqib"],
    [/नफीस|नफ़ीस/g, "nafees"],
    [/प्रिंसिपल|प्रधानाचार्य/g, "principal"],
    [/अकाउंटेंट|फीस|फ़ीस/g, "accountant fee"],
    [/रिकॉर्ड/g, "record"],
    [/नंबर|नम्बर|फोन|फ़ोन|कांटेक्ट|मोबाइल/g, "number phone"],
    [/छुट्टी|छुट्टियां|हॉलिडे|बंद/g, "chhutti holiday"],
    [/पेपर|एग्जाम|इम्तिहान|परीक्षा|टेस्ट|डेटशीट|डेट शीट/g, "paper exam datesheet"],
    [/यू\s*3|यू\s*थ्री|u\s*3|u-3|यूनिट/g, "u3 exam paper"],
    [/टी\s*1|टी\s*वन|t\s*1/g, "t1 exam"],
    [/टी\s*2|टी\s*टू|t\s*2/g, "t2 exam"],
    [/नोटिस|अनाउंसमेंट|खबर|अपडेट/g, "notice"],
    [/आईडी\s*कार्ड|पहचान\s*पत्र|कार्ड/g, "id card"],
    [/डाउनलोड|प्रिंट/g, "download"],
    [/फॉर्म|फ़ॉर्म|रजिस्टर|रजिस्ट्रेशन|अकाउंट|एडमिशन/g, "form register account"],
    [/पेंडिंग|रुका|अप्रूव|अप्रूवल|वेरीफाई/g, "pending approve"],
    [/अवार्ड\s*रोल|अवॉर्ड\s*रोल|मार्क्स|नंबर\s*लिस्ट|रिजल्ट/g, "award roll marks"],
    [/कितने|काउंट|टोटल|संख्या|स्ट्रेंथ/g, "kitne count total"],
    [/बच्चे|बच्चों|स्टूडेंट|स्टूडेंट्स|छात्र/g, "bache students"],
    [/टीचर|टीचर्स|अध्यापक|फैकल्टी|स्टाफ/g, "teacher faculty"],
    [/क्लास|कक्षा|जमात/g, "class"],
    [/मेरी|माय|अपनी/g, "meri my"],
    [/गाड़ी|गाड़ियों|बस|वैन|ट्रांसपोर्ट|रूट/g, "gaadi transport route"],
    [/बठिया|बठियां/g, "bhatian"],
    [/दुदासन|दोदासन/g, "dodasan"],
    [/साज/g, "saj"],
    [/बदाकन्ना/g, "badakanna"],
    [/महाराजपुरा/g, "maharajpura"],
    [/लाह|ला/g, "lah"],
    [/गंदी|गाली|बकवास|पागल|बेवकूफ|गधा|कुत्ता|कमीना|हरामी|साला|साले|चूतिया/g, "vulgar_abuse"],
    [/प्यार|इश्क|गर्लफ्रेंड|बॉयफ्रेंड|शादी|किस|सेक्स|हॉट|क्रश|जानू|बेबी|डार्लिंग/g, "vulgar_romance"],
    [/जोक|चुटकुला|शायरी|गाना|मूवी|फिल्म|क्रिकेट|पबजी|फ्री फायर|गेम|इंस्टा|रील|टिकटोक|खाना खाया|क्या हाल|फालतू|टाइमपास/g, "faltu_timepass"],
    [/रोल\s*नंबर|रोल\s*नम्बर/g, "roll number"],
    [/नर्सरी/g, "nursery"],
    [/एलकेजी/g, "lkg"],
    [/यूकेजी/g, "ukg"],
    [/फर्स्ट|पहली|1st/g, "1st"],
    [/सेकंड|दूसरी|2nd/g, "2nd"],
    [/थर्ड|तीसरी|3rd/g, "3rd"],
    [/फोर्थ|चौथी|4th/g, "4th"],
    [/फिफ्थ|पांचवी|पाँचवीं|5th/g, "5th"],
    [/सिक्स्थ|छठी|6th/g, "6th"],
    [/सेवंथ|सातवीं|7th/g, "7th"],
    [/एट्थ|आठवीं|8th/g, "8th"],
    [/नाइंथ|नौवीं|9th/g, "9th"],
    [/टेंथ|दसवीं|10th/g, "10th"],
    [/इलेवंथ|ग्यारहवीं|11th/g, "11th"],
    [/ट्वेल्थ|बारहवीं|12th/g, "12th"],
  ];

  for (const [pattern, replacement] of hindiMap) {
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
        { error: "Please enter or speak a valid question." },
        { status: 400 }
      );
    }

    const norm = normalizeQuery(rawQuestion);

    // =========================================================================
    // 0. STRICT SCHOOL DISCIPLINE & ANTI-MISBEHAVIOR GUARD
    // =========================================================================
    const isVulgarOrDisrespectful =
      /\b(vulgar_abuse|vulgar_romance|gandi|gali|pagal|bewakoof|gadha|kutta|kamina|harami|sala|saala|saale|chutiya|bc|mc|bsdk|fuck|fucking|shit|bitch|bastard|asshole|dick|pussy|porn|nude|sex|sexy|kiss|girlfriend|boyfriend|gf|bf|crush|i love you|love you|darling|jaanu|shadi karoge|marry me|idiot|stupid|nonsense)\b/i.test(
        norm
      );

    if (isVulgarOrDisrespectful) {
      const rebuke =
        "⚠️ SHARM KARO — DISCIPLINE WARNING: Ye EMPHSS Bawli ka Official Educational Portal hai, koi sadak-chhaap timepass chat box nahi! Ek talib-e-ilm (student) ho kar aisi behuda aur gair-akhlaqi baat likhte huye aapko apne walidain (parents) aur apne ustad (teachers) ki mehnat par sharm aani chahiye. Aapke alfaaz aapki tarbiyat aur aapke kirdar (character) ka aaina hain. Yaad rakhein — is portal ki har activity School Administration aur Principal Mr. Kafayat Hussain Sir ki nigrani mein hai. Apne kirdar ko sudharein aur sirf padhai ya school se jude sawal puchhein!";
      return privateJson({
        reply: rebuke,
        speechText:
          "Sharm karo! Ye EMPHSS Bawli ka official educational portal hai, koi timepass chat box nahi. Ek student ho kar aisi gair akhlaqi baat likhte huye aapko apne parents aur teachers ki mehnat par sharm aani chahiye. Is portal ki har activity Principal Mister Kafayat Hussain Sir ki nigrani mein hai. Apne kirdar ko sudharein aur sirf padhai par dhyan dein.",
        mode: "student",
      });
    }

    const isFaltuTimepass =
      /\b(faltu_timepass|joke|chutkula|shayari|song|gaana|movie|film|cricket|ipl|virat|rohit|dhoni|babar|pubg|free\s*fire|bgmi|tiktok|reel|reels|instagram|insta|meme|khana khaya|kya kar rahe|dost banoge|timepass|faltu|bakwas|bored)\b/i.test(
        norm
      );

    if (isFaltuTimepass) {
      const faltuRebuke =
        "⚠️ DHYAN DEIN: Ye EMPHSS Bawli ka Academic Portal hai, faltu sawalon ya timepass ki jagah nahi! Aapke walidain (parents) badi mehnat aur umeed ke saath aapko school padhne bhejte hain — apna qeemti waqt faltu baaton mein barbad karne ke bajaye apni talim (education) aur mustaqbil (future) par lagayein. Yahan sirf school exams, holidays, official contacts, Student Form, ya ID Card ke baare mein sawal puchhein.";
      return privateJson({
        reply: faltuRebuke,
        speechText:
          "Dhyan dein! Ye EMPHSS Bawli ka academic portal hai, faltu sawalon ya timepass ki jagah nahi. Aapke parents badi mehnat se aapko school padhne bhejte hain. Apna waqt faltu baaton mein barbad karne ke bajaye apni padhai par lagayein.",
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
      /\b(award roll|pending|approve|kitne|count|total|strength|enroll)\b/.test(
        norm
      ) &&
      /\b(bache|students|class|pending|award roll|gaadi|transport|route|nursery|lkg|ukg|1st|2nd|3rd|4th|5th|6th|7th|8th|9th|10th|11th|12th)\b/.test(
        norm
      );

    if (isAskingInternalStats && !isFacultyOrAdmin) {
      const reply =
        "Ye internal school record (class-wise student count, pending approvals, aur Award Roll details) sirf authorized EMPHSS Teachers aur Admin ke liye locked hai. Students school exams, chhutti (holidays), Principal Sir / Khalid Sir / Aqib Sir ke numbers, Student Form filling, aur ID Card download ke baare mein puch sakte hain!";
      return privateJson({
        reply,
        speechText: reply,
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
            select: { className: true, examName: true, maxMarksPerSubject: true },
          });
          const rollSummary =
            allRolls.length > 0
              ? allRolls
                  .map((r) => `Class ${r.className} (${r.examName})`)
                  .join(", ")
              : "Abhi tak kisi class ka Award Roll draft save nahi hua hai";
          const reply = `Award Roll Update (Session ${currentSession}): ${rollSummary}. Aap kisi bhi class ka naam bol kar puch sakte hain (jaise "4th class ka Award Roll batao") ya Award Roll tab khol kar marks enter aur print kar sakte hain.`;
          return privateJson({
            reply,
            speechText: reply,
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
          const reply = `Class ${targetClass} mein is waqt ${activeClassCount} Active student(s) hain, lekin Session ${currentSession} ke liye abhi koi Award Roll draft save nahi kiya gaya hai. Aap Teacher Portal ke "Award Roll" tab mein jaakar T1, T2, Half Yearly, ya Annual exam select karke marks save ya blank sheet print kar sakte hain.`;
          return privateJson({
            reply,
            speechText: reply,
            mode: "faculty",
            links: [{ label: "Open Award Roll", href: "/teacher/dashboard" }],
          });
        }

        const examNames = rolls.map((r) => r.examName).join(", ");
        const reply = `Class ${targetClass} Award Roll Status: Is class mein ${activeClassCount} Active student(s) enrolled hain aur [${examNames}] exam(s) ka Award Roll record database mein saved hai. Form Teacher poori class ka Award Roll print kar sakte hain aur Subject Teachers apne assigned subjects ke marks update kar sakte hain.`;
        return privateJson({
          reply,
          speechText: reply,
          mode: "faculty",
          links: [{ label: "Open Award Roll", href: "/teacher/dashboard" }],
        });
      }

      // B. Pending Students Questions (Teachers & Admin)
      if (/\b(pending|approve)\b/.test(norm)) {
        const [allPending, myClassPending] = await Promise.all([
          prisma.student.findMany({
            where: { status: "Pending" },
            select: {
              studentName: true,
              referenceId: true,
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
                },
                orderBy: { createdAt: "desc" },
              })
            : Promise.resolve([]),
        ]);

        if (targetClass) {
          const names =
            myClassPending.length > 0
              ? myClassPending
                  .slice(0, 5)
                  .map((s) => `${s.studentName} (${s.referenceId})`)
                  .join(", ")
              : "koi pending student nahi hai";
          const reply = `Class ${targetClass} mein is waqt ${myClassPending.length} student(s) Pending Approval mein hain (${names}). Poore school mein total ${allPending.length} student(s) pending hain. Aap Approvals tab se inhein 1-tap mein Verify & Approve kar sakte hain.`;
          return privateJson({
            reply,
            speechText: reply,
            mode: "faculty",
            links: [
              { label: "Open Pending Approvals", href: "/teacher/dashboard" },
            ],
          });
        }

        const reply = `Poore school mein is waqt total ${allPending.length} student(s) Pending Approval mein hain. Aap kisi specific class ka naam le kar bhi puch sakte hain (jaise "4th class mein kitne bache pending hain?").`;
        return privateJson({
          reply,
          speechText: reply,
          mode: "faculty",
          links: [{ label: "View Pending Students", href: "/admin/students?status=Pending" }],
        });
      }

      // C. Transport / Van Route Count Questions for Faculty & Admin
      if (
        /\b(gaadi|transport|route|bhatian|dodasan|saj|badakanna|maharajpura|lah)\b/.test(
          norm
        ) &&
        /\b(kitne|count|total|bache|students)\b/.test(norm)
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

        const reply = `School Transport par is waqt total ${transportStudents.length} Active student(s) aate hain. Route-wise breakdown: ${routeBreakdown}.`;
        return privateJson({
          reply,
          speechText: reply,
          mode: "faculty",
          links: [{ label: "View Transport Students", href: "/admin/students?transport=School%20Transport" }],
        });
      }

      // D. Class-Wise Enrollment / "Meri class mein kitne bache hain?" / "4th class mein kitne bache aa gaye hain?"
      if (
        askedClass ||
        /\b(kitne|count|total|strength|enroll|meri|my)\b/.test(norm)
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
          const reply = `Class ${targetClass} mein abhi tak total ${totalInClass} student(s) ne form bhara hai — jinmein se ${activeCount} Active (Approved) hain aur ${pendingCount} Pending Approval mein hain.`;
          return privateJson({
            reply,
            speechText: reply,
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

        // Overall school enrollment summary for teacher/admin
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

        const reply = `EMPHSS Portal par is waqt total ${activeAll.length} Active students, ${pendingAll} Pending students, aur ${teacherTotal} Active Teachers registered hain.${
          nonZeroClasses
            ? ` Class-wise Active students: ${nonZeroClasses}.`
            : " Abhi kisi class mein active student add nahi hua hai."
        } Aap kisi bhi class ka naam bol kar puch sakte hain, jaise "4th class mein kitne bache hain?"`;
        return privateJson({
          reply,
          speechText: reply,
          mode: "faculty",
        });
      }
    }

    // =========================================================================
    // 2. PUBLIC / STUDENT & GENERAL SCHOOL HELP QUERIES
    // =========================================================================

    // A. Contact Numbers (Principal Kafayat Sir, Khalid Sir, Aqib Sir)
    if (/\b(kafayat|principal)\b/.test(norm)) {
      const reply =
        "EMPHSS Bawli ke Principal Mr. Kafayat Hussain Sir ka official mobile number +91 9103214843 hai. Aap neeche button par tap karke seedha call kar sakte hain.";
      return privateJson({
        reply,
        speechText:
          "Principal Mister Kafayat Hussain Sir ka mobile number 9 1 0 3 2 1 4 8 4 3 hai.",
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Call Principal Sir (+91 9103214843)", href: "tel:+919103214843" }],
      });
    }

    if (/\b(khalid|record)\b/.test(norm)) {
      const reply =
        "Record Section ke Incharge Mr. Khalid Latif Dar Sir ka official mobile number +91 7006278350 hai. Record ya form correction ke liye aap unhein call kar sakte hain.";
      return privateJson({
        reply,
        speechText:
          "Record Section Mister Khalid Latif Dar Sir ka mobile number 7 0 0 6 2 7 8 3 5 0 hai.",
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Call Khalid Sir (+91 7006278350)", href: "tel:+917006278350" }],
      });
    }

    if (/\b(aqib|accountant|fee)\b/.test(norm)) {
      const reply =
        "Accountant (Fee Section) Mr. Aqib Abbas Bhatti Sir ka official mobile number +91 9149636385 hai. Fee related jankari ke liye aap unसे sampark kar sakte hain.";
      return privateJson({
        reply,
        speechText:
          "Accountant Mister Aqib Abbas Bhatti Sir ka mobile number 9 1 4 9 6 3 6 3 8 5 hai.",
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Call Aqib Sir (+91 9149636385)", href: "tel:+919149636385" }],
      });
    }

    if (/\b(number|phone|contact|helpdesk)\b/.test(norm)) {
      const reply =
        "EMPHSS Bawli Official Contacts:\n• Principal (Mr. Kafayat Hussain): +91 9103214843\n• Accountant / Fee Section (Mr. Aqib Abbas Bhatti): +91 9149636385\n• Record Section (Mr. Khalid Latif Dar): +91 7006278350";
      return privateJson({
        reply,
        speechText:
          "Principal Kafayat Sir ka number 9 1 0 3 2 1 4 8 4 3 hai. Accountant Aqib Sir ka number 9 1 4 9 6 3 6 3 8 5 hai. Aur Record Section Khalid Sir ka number 7 0 0 6 2 7 8 3 5 0 hai.",
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [
          { label: "Call Principal Sir", href: "tel:+919103214843" },
          { label: "Call Khalid Sir", href: "tel:+917006278350" },
        ],
      });
    }

    // B. Exams / U3 / Papers / Date Sheet / Notices
    if (/\b(u3|t1|t2|paper|exam|datesheet|notice)\b/.test(norm)) {
      const examNotices = activeNotices.filter((n) =>
        /\b(exam|paper|u3|u1|u2|t1|t2|test|date\s*sheet|annual|half\s*yearly)\b/i.test(
          `${n.title} ${n.content}`
        )
      );

      if (examNotices.length > 0) {
        const latest = examNotices[0];
        const reply = `Digital Notice Board Update — "${latest.title}": ${latest.content}`;
        return privateJson({
          reply,
          speechText: reply,
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "View Notice Board", href: "/#notices" }],
        });
      }

      if (activeNotices.length > 0) {
        const latest = activeNotices[0];
        const reply = `Abhi Digital Notice Board par U3 ya Exam Date Sheet ka koi naya notice nahi hai. Latest school notice hai — "${latest.title}": ${latest.content}. Jaise hi Principal Sir exam datesheet publish karenge, wo Digital Notice Board par aa jayegi.`;
        return privateJson({
          reply,
          speechText: reply,
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "Check Notice Board", href: "/#notices" }],
        });
      }

      const reply =
        "Abhi Digital Notice Board par U3 papers ya Exam Date Sheet ka koi official notice publish nahi hua hai. Jaise hi School Admin / Principal Sir exam schedule post karenge, wo Home Page ke Digital Notice Board par dikh jayega aur main aapko turant bata dunga!";
      return privateJson({
        reply,
        speechText: reply,
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Open Digital Notice Board", href: "/#notices" }],
      });
    }

    // C. Holidays / Chhutti Questions
    if (/\b(chhutti|holiday|sunday)\b/.test(norm)) {
      const holidayNotices = activeNotices.filter((n) =>
        /\b(holiday|chhutti|closed|off|vacation|winter|summer)\b/i.test(
          `${n.title} ${n.content}`
        )
      );

      if (autoHolidays.length > 0) {
        const h = autoHolidays[0];
        const [y, m, d] = h.date.split("-");
        const reply = `Official Holiday Update (${d}-${m}-${y}): "${h.title}" — ${h.description}`;
        return privateJson({
          reply,
          speechText: reply,
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "View Notice Board", href: "/#notices" }],
        });
      }

      if (holidayNotices.length > 0) {
        const n = holidayNotices[0];
        const reply = `School Holiday Notice — "${n.title}": ${n.content}`;
        return privateJson({
          reply,
          speechText: reply,
          mode: isFacultyOrAdmin ? "faculty" : "student",
          links: [{ label: "View Notice Board", href: "/#notices" }],
        });
      }

      const reply =
        "Aaj ya kal koi special school chhutti (holiday) notice nahi hai; school apne regular timing par khula hai. Jab bhi koi Government Holiday ya school chhutti hogi, wo Digital Notice Board par automatically aa jayegi.";
      return privateJson({
        reply,
        speechText: reply,
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Check Notice Board", href: "/#notices" }],
      });
    }

    // D. How to Fill Student Form / Create Account / Registration
    if (/\b(form|register|account|admission)\b/.test(norm)) {
      const statusText = registrationOpen
        ? "Online Student Registration is waqt OPEN hai!"
        : "Online Student Registration is waqt Admin ne CLOSED rakha hai.";
      const reply = `${statusText} Apna Student Profile & ID Card banane ke 3 aasan steps hain:\n1. "Student Form" (/register) kholein aur apni clear photo upload karein.\n2. Apna naam, Class (Nursery se 12th), DOB, Father/Mother ka naam, 10-digit Mobile Number, Address, aur Transport Route bharein.\n3. Parent consent tick karke submit karein — aapko turant aapki unique Student ID (jaise EMPHSS-001) mil jayegi!`;
      return privateJson({
        reply,
        speechText:
          "Apna Student Form bharne ke liye Student Form page par jayein, apni photo, naam, class, date of birth, parents ka naam aur mobile number bhar kar submit karein. Aapko turant aapki Student ID mil jayegi.",
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Open Student Form", href: "/register" }],
      });
    }

    // E. How to Download ID Card
    if (/\b(id card|download)\b/.test(norm)) {
      const reply =
        "Apna Official EMPHSS ID Card (Front & Back with QR Scanner) download karne ke liye:\n1. Top menu mein 'My ID Card' (/student) par jayein.\n2. Apni 4 details daalein: Student ID (jaise EMPHSS-001), Date of Birth, Registered Mobile Number, aur Mother's Name.\n3. Jaise hi aapke Class Form Teacher aapka form Approve karenge, aap Front & Back ID Card PNG ya PDF mein download kar sakte hain!";
      return privateJson({
        reply,
        speechText:
          "Apna ID Card download karne ke liye My ID Card page par jayein aur apni Student ID, Date of Birth, Mobile Number aur Mother Name daalein. Form Teacher ke approve karte hi aap apna Front aur Back ID card download kar sakte hain.",
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Open My ID Card", href: "/student" }],
      });
    }

    // F. Transport Routes Info (Public/Student)
    if (/\b(gaadi|transport|route|bhatian|dodasan|saj|badakanna|maharajpura|lah)\b/.test(norm)) {
      const routesList = TRANSPORT_ROUTES.join(", ");
      const reply = `EMPHSS Bawli ki school transport gaadiyan in official routes par chalti hain: ${routesList}. Form bharte waqt aap 'School Transport' select karke apna route chunn sakte hain.`;
      return privateJson({
        reply,
        speechText: reply,
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "Fill Student Form", href: "/register" }],
      });
    }

    // G. Developer Info
    if (/\b(nafees|developer|kisne banaya|who built|creator)\b/.test(norm)) {
      const reply =
        "EMPHSS Bawli ka ye official Digital School Portal aur Smart AI Assistant Nafees Ahmed Bhatti ne design aur develop kiya hai.";
      return privateJson({
        reply,
        speechText: reply,
        mode: isFacultyOrAdmin ? "faculty" : "student",
        links: [{ label: "About Developer", href: "/developer" }],
      });
    }

    // Default Response: For students asking off-topic/unrecognized questions, give a firm discipline reminder + allowed topics
    const defaultLinks: ActionLink[] = isFacultyOrAdmin
      ? [
          { label: "Teacher Dashboard", href: "/teacher/dashboard" },
          { label: "Digital Notice Board", href: "/#notices" },
        ]
      : [
          { label: "Fill Student Form", href: "/register" },
          { label: "Download My ID Card", href: "/student" },
        ];

    const isGreeting = /\b(hi|hello|salam|assalam|hey|namaste|good morning|good evening|noor|help)\b/i.test(
      norm
    );

    const defaultReply = isFacultyOrAdmin
      ? `Main Noor AI (Faculty Edition) hoon! Aap mujhse Roman English, Hindi voice, ya English mein puch sakte hain:\n• "4th class mein kitne bache aa gaye hain?"\n• "Meri class mein kitne bache pending hain?"\n• "Award Roll ka kya status hai?"\n• "Gaadiyon (Transport routes) par kitne bache aate hain?"\n• "School mein chhutti ya exam notice kya hai?"`
      : isGreeting
      ? `Assalamu Alaikum! Main Noor AI (EMPHSS Educational Assistant) hoon. Aap mujhse sirf school aur padhai se jude sawal puch sakte hain:\n• "U3 ke paper kab se start ho rahe hain?"\n• "School mein chhutti kis date ko hai?"\n• "Kafayat Sir / Khalid Sir / Aqib Sir ka number kya hai?"\n• "Main apna Student Form kaise bharun?"\n• "ID Card kaise download karun?"`
      : `⚠️ Ye sawal aapki padhai ya EMPHSS School Portal se juda hua nahi hai! Apna qeemti waqt gair-zaroori sawalon mein zaya na karein — ek student ka farz sirf apne ilm (knowledge) aur kirdar par dhyan dena hai. Yahan sirf school exams, chhutti (holidays), official phone numbers, Student Form (Roll No. & ID), ya ID Card download ke baare mein puchhein.`;

    return privateJson({
      reply: defaultReply,
      speechText: isFacultyOrAdmin
        ? "Main Noor AI Faculty Assistant hoon. Aap mujhse class enrollment, pending approvals, award roll, transport routes, ya school notices ke baare mein puch sakte hain."
        : isGreeting
        ? "Assalamu Alaikum! Main Noor AI hoon. Aap mujhse exam dates, school holidays, Principal Sir ya Khalid Sir ka phone number, student form, ya ID card download karne ke baare mein puch sakte hain."
        : "Ye sawal aapki padhai ya school portal se juda hua nahi hai. Apna qeemti waqt gair zaroori sawalon mein zaya na karein. Yahan sirf school exams, holidays, official contacts, student form, ya ID card ke baare mein puchhein.",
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
