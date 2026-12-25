"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { cachedFetchJson, invalidateClientFetchCache } from "@/lib/client-fetch";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Crown,
  Lightbulb,
  Medal,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import { DAILY_WORDS } from "@/data/daily-words";
import { DAILY_FACTS } from "@/data/daily-facts";
import { EXTRA_URDU_QUIZ } from "@/data/urdu-extra-quiz";

interface GkQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  difficulty?: "Easy" | "Medium" | "Hard";
  explanation: string;
}

// Balanced School GK Question Bank (Easy + Medium + Hard across Science, J&K, India, History, Geography & Math)
const GK_QUESTIONS: GkQuestion[] = [
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Saturn"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "Mars looks red because its surface is rich in iron oxide (rust).",
  },
  {
    question: "Which is the largest freshwater lake in Jammu & Kashmir?",
    options: ["Dal Lake", "Wular Lake", "Mansar Lake", "Pangong Lake"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "Wular Lake in Bandipora is one of the largest freshwater lakes in Asia.",
  },
  {
    question: "Which blood cells help our body fight infections and diseases?",
    options: ["Red Blood Cells", "White Blood Cells", "Platelets", "Plasma"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "White Blood Cells (Leukocytes) are the key defenders of the immune system.",
  },
  {
    question: "Which Article of the Indian Constitution guarantees the Right to Equality?",
    options: ["Article 14", "Article 19", "Article 21", "Article 32"],
    correctIndex: 0,
    difficulty: "Hard",
    explanation: "Article 14 ensures equality before the law for every person in India.",
  },
  {
    question: "What gas do plants absorb from the atmosphere for photosynthesis?",
    options: ["Oxygen", "Nitrogen", "Carbon Dioxide", "Hydrogen"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Plants use Carbon Dioxide, sunlight, and water to make food and release Oxygen.",
  },
  {
    question: "What is the SI unit of Electric Current?",
    options: ["Volt", "Watt", "Ampere", "Ohm"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "Electric current is measured in Amperes (A), named after André-Marie Ampère.",
  },
  {
    question: "Which pass connects the Kashmir Valley with Ladakh?",
    options: ["Banihal Pass", "Zoji La Pass", "Rohtang Pass", "Nathu La Pass"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "Zoji La is the high mountain pass linking Srinagar in Kashmir with Leh in Ladakh.",
  },
  {
    question: "Which is the longest river in India?",
    options: ["Yamuna", "Ganga", "Godavari", "Brahmaputra"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "The Ganga (2,525 km) is the longest river flowing through India.",
  },
  {
    question: "Which layer of Earth lies directly beneath the crust?",
    options: ["Inner Core", "Outer Core", "Mantle", "Atmosphere"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "Earth's structure from outside to inside is Crust, Mantle, Outer Core, and Inner Core.",
  },
  {
    question: "Which Indian space mission successfully landed near the Moon's South Pole in 2023?",
    options: ["Chandrayaan-1", "Chandrayaan-2", "Chandrayaan-3", "Mangalyaan"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "ISRO's Chandrayaan-3 Vikram lander made India the first country to land near the lunar south pole.",
  },
  {
    question: "Which is the largest continent on Earth by land area?",
    options: ["Africa", "North America", "Asia", "Europe"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Asia is the largest continent, covering about 30% of Earth's total land area.",
  },
  {
    question: "What is the chemical formula of Ozone, which protects Earth from UV rays?",
    options: ["O2", "O3", "CO2", "H2O"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Ozone (O3) in the stratosphere absorbs harmful ultraviolet radiation from the Sun.",
  },
  {
    question: "Which organelle contains DNA outside the cell nucleus in human cells?",
    options: ["Ribosome", "Golgi Body", "Mitochondria", "Lysosome"],
    correctIndex: 2,
    difficulty: "Hard",
    explanation: "Mitochondria possess their own circular mitochondrial DNA (mtDNA).",
  },
  {
    question: "Who is known as the Missile Man of India?",
    options: ["Dr. C.V. Raman", "Dr. A.P.J. Abdul Kalam", "Homi J. Bhabha", "Vikram Sarabhai"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "Dr. A.P.J. Abdul Kalam led India's missile and space programs and served as President.",
  },
  {
    question: "Which acid is naturally present in lemons and oranges?",
    options: ["Acetic Acid", "Lactic Acid", "Citric Acid", "Tartaric Acid"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "Citrus fruits like lemons and oranges are rich in Citric Acid and Vitamin C.",
  },
  {
    question: "Who discovered the Raman Effect, winning India's first Nobel Prize in Physics?",
    options: ["Satyendra Nath Bose", "Dr. C.V. Raman", "Meghnad Saha", "Subrahmanyan Chandrasekhar"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "Sir C.V. Raman discovered light scattering in 1928; Feb 28 is celebrated as National Science Day.",
  },
  {
    question: "Which layer of Earth's atmosphere contains the protective Ozone Layer?",
    options: ["Troposphere", "Stratosphere", "Mesosphere", "Thermosphere"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "The Ozone Layer sits in the Stratosphere and absorbs harmful UV radiation.",
  },
  {
    question: "What is the chemical formula of Baking Soda?",
    options: ["Na2CO3", "NaHCO3", "CaCO3", "NaOH"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Baking Soda is Sodium Hydrogen Carbonate (Sodium Bicarbonate, NaHCO3).",
  },
  {
    question: "Which river originates from Verinag Spring in Jammu & Kashmir?",
    options: ["Chenab", "Jhelum", "Tawi", "Indus"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "The Jhelum River rises from Verinag Spring at the foot of the Pir Panjal range.",
  },
  {
    question: "How many bones are there in an adult human body?",
    options: ["196", "206", "216", "256"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "Babies are born with around 270 bones, which fuse into 206 bones by adulthood.",
  },
  {
    question: "Which non-metal is a good conductor of electricity?",
    options: ["Sulphur", "Phosphorus", "Graphite", "Diamond"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "Graphite (an allotrope of Carbon) has free electrons that conduct electricity.",
  },
  {
    question: "In which year was the Constituent Assembly of India first convened?",
    options: ["1942", "1946", "1947", "1950"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "The Constituent Assembly held its first meeting on 9 December 1946.",
  },
  {
    question: "Which is the highest mountain peak located in India?",
    options: ["Nanda Devi", "Kangchenjunga", "Kamet", "Anamudi"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "Kangchenjunga (8,586 m) is the highest peak in India and third highest in the world.",
  },
  {
    question: "Which metal remains liquid at room temperature?",
    options: ["Iron", "Sodium", "Mercury", "Gallium"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Mercury (Hg) is the only metal that is liquid at standard room temperature.",
  },
  {
    question: "What is the value of the speed of light in vacuum (approximately)?",
    options: ["3 × 10^5 m/s", "3 × 10^6 m/s", "3 × 10^8 m/s", "3 × 10^10 m/s"],
    correctIndex: 2,
    difficulty: "Hard",
    explanation: "Light travels in vacuum at approximately 3 × 10^8 meters per second (300,000 km/s).",
  },
  {
    question: "Who wrote the famous history of Kashmir 'Rajatarangini'?",
    options: ["Banabhatta", "Kalhana", "Kalidasa", "Al-Biruni"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Kalhana wrote Rajatarangini ('River of Kings') in Sanskrit in the 12th century.",
  },
  {
    question: "Which vitamin helps in the clotting of blood?",
    options: ["Vitamin A", "Vitamin C", "Vitamin D", "Vitamin K"],
    correctIndex: 3,
    difficulty: "Medium",
    explanation: "Vitamin K is essential for producing proteins required for blood coagulation.",
  },
  {
    question: "Which dam is built on the Chenab River in Reasi district of J&K?",
    options: ["Baglihar Dam", "Salal Dam", "Uri Dam", "Dul Hasti Dam"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Salal Hydroelectric Power Station is built on the Chenab River in Reasi district.",
  },
  {
    question: "What is the powerhouse of a biological cell?",
    options: ["Nucleus", "Ribosome", "Mitochondria", "Chloroplast"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Mitochondria generate most of the cell's energy in the form of ATP.",
  },
  {
    question: "Which planet is known as the 'Red Planet'?",
    options: ["Venus", "Mars", "Jupiter", "Mercury"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "Mars appears reddish because of iron oxide (rust) on its surface.",
  },
  {
    question: "How many states are there in India currently?",
    options: ["26", "28", "29", "30"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "India currently has 28 states and 8 Union Territories.",
  },
  {
    question: "Which is the national bird of India?",
    options: ["Eagle", "Peacock", "Swan", "Sparrow"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "The Indian Peacock (Pavo cristatus) is the national bird of India.",
  },
  {
    question: "Which gas do humans breathe in to stay alive?",
    options: ["Carbon Dioxide", "Nitrogen", "Oxygen", "Helium"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Humans and animals inhale Oxygen from the air for respiration.",
  },
  {
    question: "Which is the largest continent on Earth?",
    options: ["Africa", "Europe", "Asia", "Australia"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Asia is the largest continent in both land area and population.",
  },
  {
    question: "What is the capital city of India?",
    options: ["Mumbai", "New Delhi", "Kolkata", "Bengaluru"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "New Delhi is the capital of India.",
  },
  {
    question: "Which organ pumps blood throughout the human body?",
    options: ["Lungs", "Brain", "Heart", "Liver"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "The heart continuously pumps oxygen-rich blood to all parts of the body.",
  },
  {
    question: "How many days does the Earth take to complete one revolution around the Sun?",
    options: ["30 days", "180 days", "365 days", "400 days"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "Earth takes approximately 365 days (1 year) to orbit the Sun.",
  },
  {
    question: "Which river flows through Srinagar in Jammu & Kashmir?",
    options: ["Ganga", "Jhelum", "Yamuna", "Kaveri"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "The Jhelum River flows through the Kashmir Valley and Srinagar.",
  },
  {
    question: "Which is the longest river in India?",
    options: ["Yamuna", "Ganga", "Godavari", "Narmada"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "The Ganga (2,525 km) is the longest river flowing through India.",
  },
  {
    question: "What is the chemical symbol for Water?",
    options: ["CO2", "O2", "H2O", "NaCl"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "Water is made of two Hydrogen atoms and one Oxygen atom (H2O).",
  },
  {
    question: "Which Indian state is famous for the Sun Temple at Konark?",
    options: ["Odisha", "Gujarat", "Rajasthan", "Kerala"],
    correctIndex: 0,
    difficulty: "Medium",
    explanation: "The 13th-century Konark Sun Temple is a UNESCO World Heritage site in Odisha.",
  },
  {
    question: "Which layer of Earth's atmosphere protects us from harmful UV rays?",
    options: ["Troposphere", "Ozone Layer", "Exosphere", "Mesosphere"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "The Ozone Layer in the stratosphere absorbs most of the Sun's ultraviolet radiation.",
  },
  {
    question: "Who was the first woman Prime Minister of India?",
    options: ["Sarojini Naidu", "Indira Gandhi", "Pratibha Patil", "Sucheta Kripalani"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "Indira Gandhi served as India's first woman Prime Minister from 1966 to 1977 and 1980 to 1984.",
  },
  {
    question: "Which district of Jammu & Kashmir is famous for saffron cultivation at Pampore?",
    options: ["Rajouri", "Pulwama", "Kathua", "Doda"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "Pampore in Pulwama district is known as the 'Saffron Town of Kashmir'.",
  },
  {
    question: "Which instrument is used to measure atmospheric pressure?",
    options: ["Thermometer", "Barometer", "Anemometer", "Hygrometer"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "A barometer measures air pressure and helps forecast weather changes.",
  },
  {
    question: "In which year did India adopt its Constitution (Republic Day)?",
    options: ["1947", "1948", "1950", "1952"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "The Constitution of India came into effect on 26 January 1950.",
  },
  {
    question: "Which mountain pass connects Jammu region with the Kashmir Valley via NH-44?",
    options: ["Zoji La", "Banihal Pass", "Rohtang Pass", "Nathu La"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Banihal Pass (and the Jawahar / Navyug Tunnel) connects Jammu and Kashmir Valley.",
  },
  {
    question: "Which Indian space mission successfully landed near the Moon's south pole in 2023?",
    options: ["Chandrayaan-1", "Chandrayaan-2", "Chandrayaan-3", "Aditya-L1"],
    correctIndex: 2,
    difficulty: "Hard",
    explanation: "Chandrayaan-3's Vikram lander made a historic soft landing on 23 August 2023.",
  },
  {
    question: "What is the SI unit of electrical resistance?",
    options: ["Volt", "Ampere", "Watt", "Ohm"],
    correctIndex: 3,
    difficulty: "Hard",
    explanation: "Electrical resistance is measured in Ohms (Ω), named after Georg Simon Ohm.",
  },
  {
    question: "Which Mughal emperor built the Shalimar Bagh in Srinagar?",
    options: ["Akbar", "Jahangir", "Shah Jahan", "Aurangzeb"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Emperor Jahangir built Shalimar Bagh in 1619 for his wife Nur Jahan.",
  },
  {
    question: "Which blood group is known as the 'Universal Donor' for red blood cells?",
    options: ["AB+", "O-", "A+", "B-"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "O-negative red blood cells lack A, B, and Rh antigens, making them safe for almost any recipient.",
  },
  {
    question: "Which Indian scientist won the Nobel Prize in Physics in 1930 for light scattering?",
    options: ["Homi J. Bhabha", "C. V. Raman", "Vikram Sarabhai", "Satyendra Nath Bose"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "Sir C. V. Raman discovered the Raman Effect and won the 1930 Nobel Prize in Physics.",
  },
];

// Expanded Easy + Medium + Hard Urdu Quiz Bank (24 Diverse Questions)
const URDU_QUIZ_QUESTIONS: GkQuestion[] = [
  {
    question: "اردو زبان کے مشہور شاعر 'شاعرِ مشرق' کسے کہا جاتا ہے؟",
    options: ["مرزا غالب", "علامہ محمد اقبال", "میر تقی میر", "فیض احمد فیض"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "علامہ محمد اقبال کو شاعرِ مشرق کہا جاتا ہے۔",
  },
  {
    question: "لفظ 'روشنی' کا متضاد (الٹ) کیا ہے؟",
    options: ["اجالا", "اندھیرا", "چمک", "سورج"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "'روشنی' کا متضاد لفظ 'اندھیرا' ہے۔",
  },
  {
    question: "'بابائے اردو' کا خطاب کس مشہور ادیب کو دیا گیا؟",
    options: ["سرسید احمد خان", "مولوی عبدالحق", "شبلی نعمانی", "پریم چند"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "اردو زبان کی عظیم خدمات پر مولوی عبدالحق کو 'بابائے اردو' کہا جاتا ہے۔",
  },
  {
    question: "اردو قواعد میں وہ اسم جو کسی خاص شخص، جگہ یا چیز کے نام کو ظاہر کرے، کیا کہلاتا ہے؟",
    options: ["اسمِ نکرہ", "اسمِ معرفہ (اسمِ خاص)", "ضمیر", "صفت"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "خاص نام کو اسمِ معرفہ اور عام نام کو اسمِ نکرہ کہتے ہیں۔",
  },
  {
    question: "مشہور شعر 'ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے' کس شاعر کا ہے؟",
    options: ["میر تقی میر", "مرزا اسد اللہ خان غالب", "ذوق", "حالی"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "یہ لازوال شعر مرزا اسد اللہ خان غالب کا ہے۔",
  },
  {
    question: "محاورہ 'آب آب ہونا' کے درست معنی کیا ہیں؟",
    options: ["بہت خوش ہونا", "شرمندہ ہونا", "پیاس لگنا", "تیرنا سیکھنا"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "'آب آب ہونا' کا مطلب بہت زیادہ شرمندہ ہونا ہے۔",
  },
  {
    question: "جموں و کشمیر کی گرمیوں کی راجدھانی کون سی ہے؟",
    options: ["جموں", "سری نگر", "اننت ناگ", "ادھم پور"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "سری نگر گرمیوں کی اور جموں سردیوں کی راجدھانی ہے۔",
  },
  {
    question: "لفظ 'شاعر' کی جمع کیا ہے؟",
    options: ["شاعروں", "شعراء", "اشعار", "شاعری"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "'شاعر' کی جمع 'شعراء' ہے جبکہ 'شعر' کی جمع 'اشعار' ہے۔",
  },
  {
    question: "اردو کا پہلا باقاعدہ ناول نگار کسے مانا جاتا ہے؟",
    options: ["منشی پریم چند", "ڈپٹی نذیر احمد", "رتن ناتھ سرشار", "عبدالحلیم شرر"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "ڈپٹی نذیر احمد کو اردو کا پہلا ناول نگار تسلیم کیا جاتا ہے ('مراۃ العروس')۔",
  },
  {
    question: "بھارت کا قومی جانور کون سا ہے؟",
    options: ["شیر", "بنگال ٹائیگر (باغ)", "ہاتھی", "چیتا"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "بنگال ٹائیگر بھارت کا قومی جانور ہے۔",
  },
  {
    question: "زمین کس ستارے کے گرد گھومتی ہے؟",
    options: ["چاند", "سورج", "مریخ", "زہرہ"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "زمین اور نظامِ شمسی کے تمام سیارے سورج کے گرد گھومتے ہیں۔",
  },
  {
    question: "بھارت کی سب سے لمبی ندی کون سی ہے؟",
    options: ["یمنا", "گنگا", "گوداوری", "نرمدا"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "گنگا بھارت کی سب سے لمبی ندی ہے۔",
  },
  {
    question: "سائنس کی رو سے پودے ہوا سے کون سی گیس جذب کرتے ہیں؟",
    options: ["آکسیجن", "کاربن ڈائی آکسائیڈ", "نائٹروجن", "ہائیڈروجن"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "پودے ضیائی تالیف (Photosynthesis) کے لیے کاربن ڈائی آکسائیڈ جذب کرتے ہیں۔",
  },
  {
    question: "دنیا کا سب سے بڑا سمندر (Ocean) کون سا ہے؟",
    options: ["بحرِ ہند", "بحرِ اوقیانوس", "بحرِ الکاہل (Pacific Ocean)", "بحرِ منجمد شمالی"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "بحرِ الکاہل دنیا کا سب سے بڑا اور گہرا سمندر ہے۔",
  },
  {
    question: "بھارتی آئین (Constitution) کے معمار کسے کہا جاتا ہے؟",
    options: ["مہاتما گاندھی", "ڈاکٹر بھیم راؤ امبیڈکر", "جواہر لال نہرو", "سردار پٹیل"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "ڈاکٹر بی آر امبیڈکر بھارتی آئین کی ڈرافٹنگ کمیٹی کے چیئرمین تھے۔",
  },
  {
    question: "بچوں کی مشہور نظم 'لب پہ آتی ہے دعا بن کے تمنا میری' کس نے لکھی؟",
    options: ["الطاف حسین حالی", "علامہ اقبال", "اسماعیل میرٹھی", "اکبر الہ آبادی"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "یہ خوبصورت دعا علامہ اقبال نے بچوں کے لیے لکھی تھی۔",
  },
  {
    question: "لفظ 'عروج' کا متضاد کیا ہے؟",
    options: ["بلندی", "زوال", "ترقی", "کامیابی"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "'عروج' (بلندی) کا متضاد 'زوال' ہے۔",
  },
  {
    question: "غزل کے پہلے شعر کو، جس کے دونوں مصرعے ہم قافیہ اور ہم ردیف ہوں، کیا کہتے ہیں؟",
    options: ["مقطع", "مطلع", "ردیف", "تخلص"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "غزل کے پہلے ہم قافیہ شعر کو 'مطلع' اور آخری شعر (جس میں شاعر کا تخلص ہو) کو 'مقطع' کہتے ہیں۔",
  },
  {
    question: "علی گڑھ مسلم یونیورسٹی کی بنیاد کس نے رکھی؟",
    options: ["مولانا آزاد", "سرسید احمد خان", "علامہ شبلی", "مولانا حالی"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "سرسید احمد خان نے 1875ء میں ایم اے او کالج قائم کیا جو بعد میں علی گڑھ مسلم یونیورسٹی بنا۔",
  },
  {
    question: "محاورہ 'لوہا ماننا' کا کیا مطلب ہے؟",
    options: ["لوہا خریدنا", "برتری یا طاقت تسلیم کرنا", "لڑائی کرنا", "ہار جانا"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "'لوہا ماننا' کے معنی کسی کی قابلیت یا طاقت کو تسلیم کرنا ہیں۔",
  },
  {
    question: "لفظ 'حکیم' کی جمع کیا ہے؟",
    options: ["حکام", "حکماء", "احکام", "حکمتیں"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "'حکیم' کی جمع 'حکماء' ہے (جبکہ 'حاکم' کی جمع 'حکام' اور 'حکم' کی جمع 'احکام' ہے)۔",
  },
  {
    question: "ہمارے نظامِ شمسی کا سب سے بڑا سیارہ کون سا ہے؟",
    options: ["زمین", "مریخ", "مشتری (Jupiter)", "زحل"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "مشتری (Jupiter) نظامِ شمسی کا سب سے بڑا سیارہ ہے۔",
  },
  {
    question: "مشہور افسانہ 'کفن' اور ناول 'گؤدان' کے مصنف کون ہیں؟",
    options: ["سعادت حسن منٹو", "منشی پریم چند", "کرشن چندر", "عصمت چغتائی"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "منشی پریم چند اردو اور ہندی افسانوی ادب کے عظیم مصنف تھے۔",
  },
  {
    question: "دریائے جہلم کس شہر سے ہو کر گزرتا ہے؟",
    options: ["جموں", "سری نگر", "دہلی", "شملہ"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "دریائے جہلم وادی کشمیر اور سری نگر سے ہو کر گزرتا ہے۔",
  },
  {
    question: "'مسدسِ حالی' کے ایک بند میں کتنے مصرعے ہوتے ہیں؟",
    options: ["چار", "پانچ", "چھ", "آٹھ"],
    correctIndex: 2,
    difficulty: "Hard",
    explanation: "'مسدس' عربی لفظ 'سدس' (چھ) سے ہے، اس کے ہر بند میں چھ مصرعے ہوتے ہیں۔",
  },
  {
    question: "لفظ 'قدیم' کا متضاد کیا ہے؟",
    options: ["پرانا", "جدید", "تاریخی", "عظیم"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "'قدیم' (پرانا) کا متضاد 'جدید' (نیا) ہے۔",
  },
  {
    question: "بھارت کا قومی جانور کون سا ہے؟",
    options: ["شیر", "بنگال ٹائیگر (چیتا)", "ہاتھی", "ہرن"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "رائل بنگال ٹائیگر بھارت کا قومی جانور ہے۔",
  },
  {
    question: "سورج کس سمت سے نکلتا ہے؟",
    options: ["مغرب", "مشرق", "شمال", "جنوب"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "سورج ہمیشہ مشرق (East) سے طلوع ہوتا ہے۔",
  },
  {
    question: "ہفتے میں کتنے دن ہوتے ہیں؟",
    options: ["5 دن", "6 دن", "7 دن", "8 دن"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "ایک ہفتے میں 7 دن ہوتے ہیں۔",
  },
  {
    question: "پودوں کے پتوں کا رنگ سبز کس مادے کی وجہ سے ہوتا ہے؟",
    options: ["ہیموگلوبن", "کلوروفل (Chlorophyll)", "کیلشیم", "آئرن"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "کلوروفل کی وجہ سے پتے سبز دکھائی دیتے ہیں اور خوراک بناتے ہیں۔",
  },
  {
    question: "جموں و کشمیر کا موسمِ گرما کا دارالحکومت کون سا شہر ہے؟",
    options: ["جموں", "راجوری", "سری نگر", "اننت ناگ"],
    correctIndex: 2,
    difficulty: "Easy",
    explanation: "سری نگر جموں و کشمیر کا گرمائی دارالحکومت ہے۔",
  },
  {
    question: "بھارت کا یومِ آزادی کب منایا جاتا ہے؟",
    options: ["26 جنوری", "15 اگست", "2 اکتوبر", "14 نومبر"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "بھارت 15 اگست 1947 کو آزاد ہوا تھا۔",
  },
  {
    question: "انسان کے جسم میں کتنی ہڈیاں ہوتی ہیں (بالغ انسان میں)؟",
    options: ["106", "206", "306", "250"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "ایک بالغ انسان کے جسم میں 206 ہڈیاں ہوتی ہیں۔",
  },
  {
    question: "اردو کا لفظ 'آبِ حیات' کس کی مشہور تصنیف ہے؟",
    options: ["سرسید احمد خان", "مولانا محمد حسین آزاد", "شبلی نعمانی", "ڈپٹی نذیر احمد"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "'آبِ حیات' مولانا محمد حسین آزاد کی اردو شاعری کی تاریخ پر مشہور کتاب ہے۔",
  },
  {
    question: "لفظ 'روشنی' کا متضاد (الٹ) کیا ہے؟",
    options: ["اجالا", "اندھیرا", "چمک", "نور"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "'روشنی' کا متضاد 'اندھیرا' یا 'تاریکی' ہے۔",
  },
  {
    question: "زمین پر پینے کے قابل میٹھا پانی تقریباً کتنے فیصد ہے؟",
    options: ["50 فیصد", "25 فیصد", "تقریباً 3 فیصد", "70 فیصد"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "زمین کا 71% حصہ پانی ہے لیکن اس میں سے صرف تقریباً 3% میٹھا پانی ہے۔",
  },
  {
    question: "کشمیر کی مشہور 'ڈل جھیل' کس شہر میں واقع ہے؟",
    options: ["جموں", "سری نگر", "پہلگام", "گلمرگ"],
    correctIndex: 1,
    difficulty: "Easy",
    explanation: "خوبصورت ڈل جھیل سری نگر میں واقع ہے۔",
  },
  {
    question: "بھارت کے پہلے وزیرِ اعظم کون تھے؟",
    options: ["سردار پٹیل", "پنڈت جواہر لال نہرو", "ڈاکٹر راجندر پرساد", "مولانا ابوالکلام آزاد"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "پنڈت جواہر لال نہرو بھارت کے پہلے وزیرِ اعظم تھے۔",
  },
  {
    question: "شہاب الدین غوری اور پرتھوی راج چوہان کے درمیان ترائن کی دوسری جنگ کب ہوئی؟",
    options: ["1191", "1192", "1526", "1757"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "ترائن کی دوسری جنگ 1192ء میں ہوئی تھی۔",
  },
  {
    question: "انسانی خون کا رنگ سرخ کس پروٹین کی وجہ سے ہوتا ہے؟",
    options: ["انسولین", "ہیموگلوبن", "کیراٹین", "کولاجن"],
    correctIndex: 1,
    difficulty: "Medium",
    explanation: "ہیموگلوبن خون کو سرخ رنگ دیتا ہے اور آکسیجن پہنچاتا ہے۔",
  },
  {
    question: "پیر پنجال پہاڑی سلسلہ کس خطے کو کشمیر کی وادی سے جوڑتا ہے؟",
    options: ["لداخ", "جموں و راجوری", "پنجاب", "ہماچل"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "پیر پنجال رینج جموں، راجوری اور پونچھ کو کشمیر وادی سے ملاتی ہے۔",
  },
  {
    question: "مشہور شاعر مرزا اسد اللہ خان غالب کس شہر میں پیدا ہوئے؟",
    options: ["دہلی", "آگرہ", "لکھنؤ", "لاہور"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "مرزا غالب 1797ء میں آگرہ میں پیدا ہوئے تھے۔",
  },
  {
    question: "لفظ 'شمس' کے کیا معنی ہیں؟",
    options: ["چاند", "ستارہ", "سورج", "آسمان"],
    correctIndex: 2,
    difficulty: "Medium",
    explanation: "عربی و اردو میں 'شمس' کے معنی 'سورج' اور 'قمر' کے معنی 'چاند' ہیں۔",
  },
  {
    question: "سائنس کی وہ شاخ جو ستاروں اور سیاروں کا مطالعہ کرتی ہے کیا کہلاتی ہے؟",
    options: ["جیولوجی", "فلکیات (Astronomy)", "باٹنی", "کیمسٹری"],
    correctIndex: 1,
    difficulty: "Hard",
    explanation: "علمِ فلکیات (Astronomy) میں ستاروں، سیاروں اور کہکشاؤں کا مطالعہ کیا جاتا ہے۔",
  },
  ...EXTRA_URDU_QUIZ.map((u) => ({
    ...u,
    options: u.options as [string, string, string, string],
  })),
];

function getDaySeed(): number {
  const now = new Date();
  return now.getFullYear() * 366 + (now.getMonth() + 1) * 31 + now.getDate();
}

const SEEN_GK_STORAGE_KEY = "emphss_seen_gk_v2";
const SEEN_URDU_STORAGE_KEY = "emphss_seen_urdu_v2";

function questionSignature(q: GkQuestion): string {
  return q.question.trim().toLowerCase().slice(0, 72);
}

function readSeenList(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveSeenSignature(key: string, sig: string, maxKeep = 500): string[] {
  const existing = readSeenList(key);
  if (existing.includes(sig)) return existing;
  const updated = [...existing, sig].slice(-maxKeep);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(key, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

interface LeaderboardEntry {
  studentId: string;
  referenceId: string;
  studentName: string;
  currentClass: string;
  correctCount: number;
  attemptedCount: number;
  points: number;
}

function getClassLevel(className?: string | null): "junior" | "middle" | "senior" | "all" {
  const c = (className || "").toLowerCase();
  if (!c) return "all";
  if (/nursery|lkg|ukg|\b1st\b|\b2nd\b|\b3rd\b|class\s*[123]\b/.test(c)) {
    return "junior";
  }
  if (/\b4th\b|\b5th\b|\b6th\b|\b7th\b|class\s*[4567]\b/.test(c)) {
    return "middle";
  }
  if (/\b8th\b|\b9th\b|\b10th\b|\b11th\b|\b12th\b|class\s*(8|9|10|11|12)\b/.test(c)) {
    return "senior";
  }
  return "all";
}

function matchesClassLevel(
  difficulty: "Easy" | "Medium" | "Hard" | undefined,
  level: "junior" | "middle" | "senior" | "all"
): boolean {
  if (level === "all" || !difficulty) return true;
  if (level === "junior") return difficulty === "Easy";
  if (level === "middle") return difficulty === "Medium" || difficulty === "Easy";
  return difficulty === "Hard" || difficulty === "Medium";
}

function formatLeaderboardDisplayName(fullName: string): string {
  return (fullName || "Student").trim();
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleQuestionOptions(q: GkQuestion): GkQuestion {
  const correctText = q.options[q.correctIndex] ?? q.options[0];
  const shuffledOpts = shuffleArray(q.options) as [string, string, string, string];
  const nextIndex = shuffledOpts.indexOf(correctText);
  return {
    ...q,
    options: shuffledOpts,
    correctIndex: nextIndex >= 0 ? nextIndex : q.correctIndex,
  };
}

export function DailyLearningCorner() {
  const seed = useMemo(() => getDaySeed(), []);
  const [activeTab, setActiveTab] = useState<"quiz" | "urdu" | "word" | "fact">(
    "quiz"
  );
  const [studentClass, setStudentClass] = useState<string | null>(null);
  const classLevel = useMemo(() => getClassLevel(studentClass), [studentClass]);
  const [gkPool, setGkPool] = useState<GkQuestion[]>(() => shuffleArray(GK_QUESTIONS).map(shuffleQuestionOptions));
  const [urduPool, setUrduPool] = useState<GkQuestion[]>(() => shuffleArray(URDU_QUIZ_QUESTIONS).map(shuffleQuestionOptions));
  const [seenGk, setSeenGk] = useState<string[]>(() => readSeenList(SEEN_GK_STORAGE_KEY));
  const [seenUrdu, setSeenUrdu] = useState<string[]>(() => readSeenList(SEEN_URDU_STORAGE_KEY));
  const [gkFallbackIdx, setGkFallbackIdx] = useState(0);
  const [urduFallbackIdx, setUrduFallbackIdx] = useState(0);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [lockedQuestion, setLockedQuestion] = useState<GkQuestion | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [feedbackStage, setFeedbackStage] = useState<
    "idle" | "reveal" | "action"
  >("idle");
  const stageTimerRef = useRef<number | null>(null);
  const fetchingMoreRef = useRef(false);
  const fetchingUrduRef = useRef(false);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myScore, setMyScore] = useState<LeaderboardEntry | null>(null);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [isLoggedInStudent, setIsLoggedInStudent] = useState<boolean>(false);
  const [guestSaveHint, setGuestSaveHint] = useState<boolean>(false);

  function clearStageTimer() {
    if (stageTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => clearStageTimer();
  }, [classLevel]);

  const fetchMoreLiveGk = useCallback(async (level: ReturnType<typeof getClassLevel>) => {
    if (fetchingMoreRef.current) return;
    fetchingMoreRef.current = true;
    try {
      const levelParam =
        level !== "all" ? `?level=${encodeURIComponent(level)}` : "";
      const res = await fetch(`/api/daily-quiz${levelParam}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.questions) && data.questions.length > 0) {
        setGkPool((prev) => {
          const existingSigs = new Set(prev.map(questionSignature));
          const fresh = (data.questions as GkQuestion[])
            .filter((q) => !existingSigs.has(questionSignature(q)))
            .map(shuffleQuestionOptions);
          return [...fresh, ...prev];
        });
      }
    } catch {
      // ignore offline
    } finally {
      fetchingMoreRef.current = false;
    }
  }, []);

  const fetchMoreLiveUrdu = useCallback(async () => {
    if (fetchingUrduRef.current) return;
    fetchingUrduRef.current = true;
    try {
      const qs = new URLSearchParams({ lang: "ur" });
      if (classLevel !== "all") qs.set("level", classLevel);
      const res = await fetch(`/api/daily-quiz?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.questions) && data.questions.length > 0) {
        setUrduPool((prev) => {
          const existingSigs = new Set(prev.map(questionSignature));
          const fresh = (data.questions as GkQuestion[])
            .filter((q) => !existingSigs.has(questionSignature(q)))
            .map(shuffleQuestionOptions);
          return [...fresh, ...prev];
        });
      }
    } catch {
      // ignore offline
    } finally {
      fetchingUrduRef.current = false;
    }
  }, [classLevel]);

  async function refreshLeaderboard(force = false) {
    try {
      const savedToken =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_student_token")
          : null;
      const data = await cachedFetchJson<{
        leaderboard?: LeaderboardEntry[];
        myScore?: LeaderboardEntry | null;
        myRank?: number | null;
        isLoggedInStudent?: boolean;
      }>("/api/quiz-leaderboard", {
        ttlMs: 20_000,
        force,
        headers: savedToken ? { "x-emphss-student-token": savedToken } : undefined,
      });
      if (!data) return;
      setLeaderboard(data.leaderboard || []);
      setMyScore(data.myScore ?? null);
      setMyRank(typeof data.myRank === "number" ? data.myRank : null);
      setIsLoggedInStudent(Boolean(data.isLoggedInStudent));
      if (data.isLoggedInStudent) setGuestSaveHint(false);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    // Load the class before requesting questions to avoid fetching both
    // the generic pool and the student's level on the same visit.
    let cancelled = false;
    const savedToken =
      typeof window !== "undefined"
        ? window.localStorage.getItem("emphss_student_token")
        : null;
    const profile = savedToken
      ? cachedFetchJson<{ student?: { currentClass?: string } }>("/api/students/me", {
          ttlMs: 15_000,
          headers: { "x-emphss-student-token": savedToken },
        })
      : Promise.resolve(null);

    void profile.then((data) => {
      if (cancelled) return;
      const cls = data?.student?.currentClass ?? null;
      setStudentClass(cls);
      void fetchMoreLiveGk(getClassLevel(cls));
    });
    const frame = requestAnimationFrame(() => void refreshLeaderboard());
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [fetchMoreLiveGk]);

  // Pick strictly UNSEEN question matching student's class level first, then any unseen in pool
  const currentGkQuestion = useMemo(() => {
    const seenSet = new Set(seenGk);
    const levelUnseen = gkPool.filter(
      (q) =>
        matchesClassLevel(q.difficulty, classLevel) &&
        !seenSet.has(questionSignature(q))
    );
    if (levelUnseen.length > 0) {
      return levelUnseen[0];
    }
    const anyUnseen = gkPool.filter((q) => !seenSet.has(questionSignature(q)));
    if (anyUnseen.length > 0) {
      return anyUnseen[0];
    }
    const levelFiltered = gkPool.filter((q) =>
      matchesClassLevel(q.difficulty, classLevel)
    );
    const pool = levelFiltered.length > 0 ? levelFiltered : gkPool;
    return pool[(seed + gkFallbackIdx) % pool.length];
  }, [gkPool, seenGk, seed, gkFallbackIdx, classLevel]);

  const currentUrduQuestion = useMemo(() => {
    const seenSet = new Set(seenUrdu);
    const levelUnseen = urduPool.filter(
      (q) =>
        matchesClassLevel(q.difficulty, classLevel) &&
        !seenSet.has(questionSignature(q))
    );
    if (levelUnseen.length > 0) {
      return levelUnseen[0];
    }
    const anyUnseen = urduPool.filter(
      (q) => !seenSet.has(questionSignature(q))
    );
    if (anyUnseen.length > 0) {
      return anyUnseen[0];
    }
    const levelFiltered = urduPool.filter((q) =>
      matchesClassLevel(q.difficulty, classLevel)
    );
    const pool = levelFiltered.length > 0 ? levelFiltered : urduPool;
    return pool[(seed + urduFallbackIdx) % pool.length];
  }, [urduPool, seenUrdu, seed, urduFallbackIdx, classLevel]);

  const activeGeneratedQuestion =
    activeTab === "urdu" ? currentUrduQuestion : currentGkQuestion;
  const currentQuestion = lockedQuestion ?? activeGeneratedQuestion;
  const todayWord = DAILY_WORDS[seed % DAILY_WORDS.length];
  const todayFact = DAILY_FACTS[seed % DAILY_FACTS.length];

  async function handleSelectOption(idx: number) {
    if (selectedOption !== null) return;
    clearStageTimer();
    setLockedQuestion(currentQuestion);
    setSelectedOption(idx);
    const right = idx === currentQuestion.correctIndex;
    setIsCorrect(right);
    setFeedbackStage("reveal");

    // Immediately persist seen signature so refreshing or switching tabs never repeats this question
    const sig = questionSignature(currentQuestion);
    if (activeTab === "urdu") {
      setSeenUrdu(saveSeenSignature(SEEN_URDU_STORAGE_KEY, sig, 250));
    } else {
      setSeenGk(saveSeenSignature(SEEN_GK_STORAGE_KEY, sig, 600));
    }
    if (typeof window !== "undefined") {
      stageTimerRef.current = window.setTimeout(() => {
        setFeedbackStage("action");
      }, 1500);
    }

    try {
      const savedToken =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_student_token")
          : null;
      const res = await fetch("/api/quiz-leaderboard", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(savedToken ? { "x-emphss-student-token": savedToken } : {}),
        },
        body: JSON.stringify({ isCorrect: right }),
      });
      if (res.ok) {
        const postData = await res.json().catch(() => null);
        if (postData?.saved) {
          setGuestSaveHint(false);
          if (postData.myScore) {
            setMyScore(postData.myScore);
            setIsLoggedInStudent(true);
          }
          invalidateClientFetchCache("/api/quiz-leaderboard");
          await refreshLeaderboard(true);
        } else if (postData?.reason === "guest" && right) {
          setGuestSaveHint(true);
        }
      }
    } catch {
      // ignore
    }
  }

  function handleNextQuestion() {
    clearStageTimer();
    const sig = questionSignature(currentQuestion);

    if (activeTab === "urdu") {
      const updated = saveSeenSignature(SEEN_URDU_STORAGE_KEY, sig, 250);
      setSeenUrdu(updated);
      setUrduFallbackIdx((p) => p + 1);

      const seenSet = new Set(updated);
      const remainingUnseen = urduPool.filter((q) => !seenSet.has(questionSignature(q))).length;
      if (remainingUnseen < 8) {
        fetchMoreLiveUrdu();
      }
    } else {
      const updated = saveSeenSignature(SEEN_GK_STORAGE_KEY, sig, 600);
      setSeenGk(updated);
      setGkFallbackIdx((p) => p + 1);

      const seenSet = new Set(updated);
      const remainingUnseen = gkPool.filter((q) => !seenSet.has(questionSignature(q))).length;
      if (remainingUnseen < 8) {
        fetchMoreLiveGk(classLevel);
      }
    }

    setLockedQuestion(null);
    setSelectedOption(null);
    setIsCorrect(false);
    setFeedbackStage("idle");
  }

  const difficultyBadgeStyle =
    currentQuestion.difficulty === "Hard"
      ? "bg-purple-100 text-purple-900 border-purple-200"
      : currentQuestion.difficulty === "Medium"
      ? "bg-sky-100 text-sky-900 border-sky-200"
      : "bg-emerald-100 text-emerald-900 border-emerald-200";

  return (
    <section
      className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-5 pb-2 sm:px-6 sm:pt-6"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {/* Header + 4-Tab Segmented Bar */}
        <div className="border-b border-slate-100 bg-gradient-to-r from-[#0F2942] via-[#133454] to-[#0F2942] p-4 text-white sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-xs">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold text-white sm:text-lg">
                  Student Daily Learning Corner
                </h2>
                <p className="text-[11px] text-amber-200/90 sm:text-xs">
                  Easy, Medium &amp; Hard GK + Urdu Quizzes (+10 pts each) • New every time!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white/10 p-1 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => {
                  clearStageTimer();
                  setLockedQuestion(null);
                  setActiveTab("quiz");
                  setSelectedOption(null);
                  setIsCorrect(false);
                  setFeedbackStage("idle");
                }}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "quiz"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Brain className="h-3.5 w-3.5 shrink-0" />
                <span>GK</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearStageTimer();
                  setLockedQuestion(null);
                  setActiveTab("urdu");
                  setSelectedOption(null);
                  setIsCorrect(false);
                  setFeedbackStage("idle");
                }}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "urdu"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <span>اردو</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("word")}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "word"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("fact")}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "fact"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                <span>Fact</span>
              </button>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6">
          {/* TAB 1 & 2: GK QUIZ & URDU QUIZ */}
          {(activeTab === "quiz" || activeTab === "urdu") && (
            <div dir={activeTab === "urdu" ? "rtl" : "ltr"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-900 uppercase">
                    Live Quiz
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold ${difficultyBadgeStyle}`}
                  >
                    {currentQuestion.difficulty || "Medium"} Level
                  </span>
                  {selectedOption !== null && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold transition-all ${
                        isCorrect
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {isCorrect ? "✓ Correct (+10 pts)" : "✗ Check Green Answer"}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  dir="ltr"
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-extrabold transition-all ${
                    selectedOption !== null
                      ? "bg-[#0F2942] text-amber-300 shadow-xs hover:bg-[#163B5E]"
                      : "bg-slate-100 text-[#0F2942] hover:bg-slate-200"
                  }`}
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{selectedOption !== null ? "Next Quiz →" : "Next Quiz"}</span>
                </button>
              </div>

              <h3 className="font-heading mt-2.5 text-base font-extrabold text-[#0F2942] sm:text-lg">
                {currentQuestion.question}
              </h3>

              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const answered = selectedOption !== null;
                  const isSelected = selectedOption === idx;
                  const isRight = idx === currentQuestion.correctIndex;
                  let btnStyle =
                    "border-slate-200 bg-slate-50/70 text-[#0F2942] hover:border-[#0F2942]/40 hover:bg-white";
                  if (answered && isRight) {
                    btnStyle =
                      "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200";
                  } else if (answered && isSelected && !isRight) {
                    btnStyle =
                      "border-rose-400 bg-rose-50 text-rose-800 ring-2 ring-rose-200";
                  } else if (answered) {
                    btnStyle =
                      "border-slate-200 bg-slate-50/50 text-slate-400 opacity-75";
                  }

                  if (answered) {
                    return (
                      <div
                        key={opt}
                        role="status"
                        className={`flex min-h-[46px] flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${btnStyle}`}
                      >
                        <span className="min-w-0">
                          <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md bg-white text-[11px] font-extrabold text-[#0F2942] shadow-2xs">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          {opt}
                        </span>

                        {isRight && (feedbackStage === "reveal" || !isCorrect) && (
                          <span
                            dir="ltr"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 text-[10.5px] font-extrabold text-white shadow-2xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isCorrect ? "Correct!" : "Right Answer"}</span>
                          </span>
                        )}

                        {isRight && isCorrect && feedbackStage === "action" && (
                          <Link
                            href="/quiz-leaderboard"
                            dir="ltr"
                            className="emphss-rise inline-flex shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-amber-400 to-amber-300 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942] shadow-xs transition-transform hover:scale-[1.02]"
                          >
                            <Trophy className="h-3.5 w-3.5 animate-bounce text-[#0F2942]" />
                            <span>Check Rank →</span>
                          </Link>
                        )}

                        {isSelected && !isRight && (
                          <span
                            dir="ltr"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[10.5px] font-extrabold text-white shadow-2xs"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>
                              {feedbackStage === "action" ? "Wrong • Try Next" : "Wrong"}
                            </span>
                          </span>
                        )}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${btnStyle}`}
                    >
                      <span>
                        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md bg-white text-[11px] font-extrabold text-[#0F2942] shadow-2xs">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>
              {guestSaveHint && !isLoggedInStudent && (
                <div
                  dir="ltr"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-950"
                >
                  <span>
                    Sign in to your Student ID to save your points &amp; appear on the Leaderboard!
                  </span>
                  <Link
                    href="/student-corner"
                    className="shrink-0 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    Student Login →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WORD OF THE DAY */}
          {activeTab === "word" && (
            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/60 to-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase">
                  Word of the Day
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                  {todayWord.type}
                </span>
              </div>
              <h3 className="font-heading mt-2 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
                {todayWord.word}
              </h3>
              <p className="mt-2 text-sm font-semibold text-slate-700">
                <strong className="text-[#0F2942]">Meaning:</strong>{" "}
                {todayWord.meaning}
              </p>
              <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:text-sm">
                <strong className="text-amber-700">Example:</strong> &ldquo;
                {todayWord.example}&rdquo;
              </p>
              {guestSaveHint && !isLoggedInStudent && (
                <div
                  dir="ltr"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-950"
                >
                  <span>
                    Sign in to your Student ID to save your points &amp; appear on the Leaderboard!
                  </span>
                  <Link
                    href="/student-corner"
                    className="shrink-0 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    Student Login →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: FACT OF THE DAY */}
          {activeTab === "fact" && (
            <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-white p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                  Fact of the Day
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-sky-900 shadow-2xs">
                  {todayFact.topic}
                </span>
              </div>
              <p className="font-heading mt-3 text-base leading-relaxed font-extrabold text-[#0F2942] sm:text-lg">
                {todayFact.fact}
              </p>
              {guestSaveHint && !isLoggedInStudent && (
                <div
                  dir="ltr"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-950"
                >
                  <span>
                    Sign in to your Student ID to save your points &amp; appear on the Leaderboard!
                  </span>
                  <Link
                    href="/student-corner"
                    className="shrink-0 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    Student Login →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* CLEAN 1-LINE LIVE QUIZ LEADERBOARD STRIP */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#0F2942] via-[#15385A] to-[#0B2034] p-3 text-white shadow-md sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap text-amber-300 sm:text-xs">
                <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Quiz Leaderboard</span>
              </div>

              <Link
                href="/quiz-leaderboard"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-amber-400 to-amber-300 px-2.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs transition-all hover:from-amber-300 hover:to-amber-200 sm:rounded-xl sm:px-3.5 sm:py-1.5 sm:text-xs"
              >
                <span>Full Leaderboard</span>
                <ArrowRight className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              </Link>
            </div>

            {isLoggedInStudent && myScore && myScore.points > 0 && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-amber-200">
                    Your Standing: {myRank ? `#${myRank} • ` : ""}
                    {myScore.studentName}
                  </p>
                  <p className="text-[10.5px] font-semibold text-slate-200">
                    Class {myScore.currentClass} • {myScore.correctCount} correct this week
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-[#0F2942]">
                  {myScore.points} pts
                </span>
              </div>
            )}

            {leaderboard.length > 0 ? (
              <div className="mt-2.5 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-white/8">
                {leaderboard.slice(0, 3).map((leader, idx) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;
                  const displayName = formatLeaderboardDisplayName(leader.studentName);
                  return (
                    <div
                      key={leader.studentId}
                      className={`flex items-center justify-between gap-2.5 px-3 py-2.5 sm:px-3.5 ${
                        isFirst ? "bg-amber-400/15" : ""
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                            isFirst
                              ? "bg-amber-400 text-[#0F2942]"
                              : isSecond
                              ? "bg-slate-200 text-[#0F2942]"
                              : "bg-amber-700 text-amber-100"
                          }`}
                        >
                          {isFirst ? (
                            <Crown className="h-3.5 w-3.5" />
                          ) : (
                            <Medal className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold leading-tight text-white sm:text-sm">
                            <span className="mr-1.5 text-amber-300">#{idx + 1}</span>
                            {displayName}
                          </p>
                          <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-300">
                            Class {leader.currentClass}
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-[#0F2942]">
                        {leader.points} pts
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-xs font-medium text-slate-200">
                Top quiz scorers will appear here with Rank, Name, Class &amp; Points.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
