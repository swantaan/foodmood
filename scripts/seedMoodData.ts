// scripts/seedMoodData.ts
// Run with: npx ts-node scripts/seedMoodData.ts

import { initializeApp } from 'firebase/app';
import { getFirestore, setDoc, doc, Timestamp } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const USER_ID = process.env.SEED_USER_ID || process.env.NEXT_PUBLIC_SEED_USER_ID;

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('[ERROR] Missing Firebase configuration environment variables.');
  console.error('Please ensure NEXT_PUBLIC_FIREBASE_API_KEY and NEXT_PUBLIC_FIREBASE_PROJECT_ID are set.');
  process.exit(1);
}

if (!USER_ID) {
  console.error('[ERROR] Missing SEED_USER_ID environment variable.');
  console.error('Please specify the Firebase User UID you want to seed data for.');
  process.exit(1);
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const generateMoodDocId = (userId: string, date: Date) => {
  const dateStr = date.toISOString().split('T')[0];
  return `${userId}_${dateStr}`;
};

// Generate realistic mood data for the last 6 months with gaps
const generateMoodData = () => {
  const moodData = [];
  const today = new Date();
  const sixMonthsAgo = new Date(today);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  // Helper function to generate random mood score (1-10, weighted towards 6-8)
  const getRandomMoodScore = () => {
    const weights = [
      { score: 1, weight: 0.01 },   // Terrible day
      { score: 2, weight: 0.02 },   // Very bad day
      { score: 3, weight: 0.05 },   // Bad day
      { score: 4, weight: 0.08 },   // Poor day
      { score: 5, weight: 0.12 },   // Neutral day
      { score: 6, weight: 0.18 },   // Decent day
      { score: 7, weight: 0.22 },   // Good day
      { score: 8, weight: 0.18 },   // Great day
      { score: 9, weight: 0.10 },   // Excellent day
      { score: 10, weight: 0.04 },  // Perfect day
    ];

    const random = Math.random();
    let cumulative = 0;

    for (const { score, weight } of weights) {
      cumulative += weight;
      if (random <= cumulative) {
        return score;
      }
    }

    return 7;
  };

  const shouldSkipDay = () => {
    const baseSkipChance = 0.10;
    return Math.random() < baseSkipChance;
  };

  const shouldCreateConsecutiveGap = () => {
    return Math.random() < 0.06;
  };

  const currentDate = new Date(sixMonthsAgo);
  let consecutiveGapDays = 0;

  while (currentDate <= today) {
    if (consecutiveGapDays === 0 && shouldCreateConsecutiveGap()) {
      consecutiveGapDays = Math.floor(Math.random() * 4) + 2;
    }

    if (consecutiveGapDays > 0) {
      consecutiveGapDays--;
    } else if (!shouldSkipDay()) {
      const moodScore = getRandomMoodScore();
      const dateForEntry = new Date(currentDate);
      dateForEntry.setHours(0, 0, 0, 0);

      moodData.push({
        date: new Date(dateForEntry),
        score: moodScore,
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return moodData;
};

// Function to seed the data
async function seedMoodData() {
  try {
    console.log('[INFO] Starting to seed mood data...');

    const moodEntries = generateMoodData();

    console.log(`[INFO] Generated ${moodEntries.length} mood entries over 6 months`);

    for (let i = 0; i < moodEntries.length; i++) {
      const entry = moodEntries[i];
      const docId = generateMoodDocId(USER_ID as string, entry.date);

      await setDoc(doc(db, 'moodEntries', docId), {
        userId: USER_ID,
        score: entry.score,
        date: Timestamp.fromDate(entry.date),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      if ((i + 1) % 30 === 0) {
        console.log(`[PROGRESS] Added ${i + 1}/${moodEntries.length} mood entries...`);
      }
    }

    console.log(`[SUCCESS] Mood data seeding completed. Added ${moodEntries.length} entries.`);
    process.exit(0);
  } catch (error) {
    console.error('[ERROR] Error seeding mood data:', error);
    process.exit(1);
  }
}

seedMoodData();
