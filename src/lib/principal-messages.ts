export interface PrincipalMessage {
  category: "Islamic Values" | "For Parents" | "For Students" | "Character" | "Discipline";
  message: string;
  reference?: string;
}

/**
 * Curated messages from the Principal's Desk.
 * A new message is shown automatically every 2 days (IST), cycling through the list.
 */
export const PRINCIPAL_MESSAGES: PrincipalMessage[] = [
  {
    category: "Islamic Values",
    message:
      "Seeking knowledge is a duty upon every Muslim. Let every lesson you learn at EMPHSS bring you closer to wisdom, good character, and service to humanity.",
    reference: "Inspired by Sunan Ibn Majah",
  },
  {
    category: "For Parents",
    message:
      "Dear Parents, your child's first school is the home. Ten minutes of daily conversation about their studies builds more confidence than any tuition can.",
  },
  {
    category: "For Students",
    message:
      "Success is not a gift; it is earned every single day. Come to school on time, complete your homework honestly, and never be afraid to ask questions.",
  },
  {
    category: "Islamic Values",
    message:
      "\u201CMy Lord, increase me in knowledge.\u201D Begin every study session with this beautiful prayer, and Allah will place barakah in your efforts.",
    reference: "Surah Taha (20:114)",
  },
  {
    category: "Character",
    message:
      "The best among you are those with the best manners. Respect your teachers, help your classmates, and be gentle with everyone around you.",
    reference: "Inspired by Sahih al-Bukhari",
  },
  {
    category: "For Parents",
    message:
      "Please ensure your child sleeps early and has a healthy breakfast. A rested mind learns twice as fast and remembers twice as long.",
  },
  {
    category: "Discipline",
    message:
      "Discipline is choosing between what you want now and what you want most. A neat uniform, a clean bag, and punctuality reflect a disciplined student.",
  },
  {
    category: "Islamic Values",
    message:
      "Honesty is the foundation of faith. Never copy in examinations \u2014 an honest 60 marks is far greater than a dishonest 100.",
  },
  {
    category: "For Students",
    message:
      "Limit your mobile phone time. Use technology to learn, not to waste your precious hours. Your future is being built today.",
  },
  {
    category: "For Parents",
    message:
      "Praise your child's effort, not just their marks. Encouragement at home turns an average student into a confident achiever.",
  },
  {
    category: "Character",
    message:
      "Kindness costs nothing but means everything. Smile at your classmates, greet your teachers with Salaam, and keep our campus clean.",
  },
  {
    category: "Islamic Values",
    message:
      "Patience and prayer are the keys to success. When studies feel hard, stay steady \u2014 indeed, with every hardship comes ease.",
    reference: "Surah Ash-Sharh (94:6)",
  },
  {
    category: "For Students",
    message:
      "Read at least one page of a good book every day. Readers become leaders, and leaders change their communities.",
  },
  {
    category: "For Parents",
    message:
      "Stay connected with your child's teachers. Attend parent meetings and check your child's notebooks weekly \u2014 together we can do wonders.",
  },
  {
    category: "Discipline",
    message:
      "Regular attendance is the first step to excellence. Every day missed is a lesson lost. Let us aim for 100% attendance this session.",
  },
  {
    category: "Islamic Values",
    message:
      "Respect for parents is a path to Paradise. Begin and end your day by greeting your parents with love and gratitude.",
  },
];

function getIstDayNumber(): number {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return Math.floor(istMs / 86_400_000);
}

/** Returns the Principal's message for the current 2-day window (IST). */
export function getCurrentPrincipalMessage(): PrincipalMessage {
  const windowIndex = Math.floor(getIstDayNumber() / 2);
  return PRINCIPAL_MESSAGES[windowIndex % PRINCIPAL_MESSAGES.length];
}
