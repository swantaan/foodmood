// scripts/seedSleepData.ts
// Run with: npx ts-node scripts/seedSleepData.ts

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

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const generateSleepDocId = (userId: string, date: Date) => {
  const dateStr = date.toISOString().split('T')[0];
  return `${userId}_${dateStr}`;
};

// Generate realistic sleep data for the last 6 months with gaps
const generateSleepData = () => {
  const sleepData = [];
  const today = new Date();
  const sixMonthsAgo = new Date(today);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  // Helper function to generate random sleep hours (5-10 hours, weighted towards 7-8)
  const getRandomSleepHours = () => {
    const weights = [
      { hours: 5.0, weight: 0.02 },
      { hours: 5.5, weight: 0.03 },
      { hours: 6.0, weight: 0.08 },
      { hours: 6.5, weight: 0.12 },
      { hours: 7.0, weight: 0.20 },
      { hours: 7.5, weight: 0.25 },
      { hours: 8.0, weight: 0.20 },
      { hours: 8.5, weight: 0.07 },
      { hours: 9.0, weight: 0.02 },
      { hours: 9.5, weight: 0.01 },
    ];

    const random = Math.random();
    let cumulative = 0;

    for (const { hours, weight } of weights) {
      cumulative += weight;
      if (random <= cumulative) {
        return hours;
      }
    }

    return 7.5;
  };

  const shouldSkipDay = () => {
    const baseSkipChance = 0.10;
    return Math.random() < baseSkipChance;
  };

  const shouldCreateConsecutiveGap = () => {
    return Math.random() < 0.05;
  };

  const currentDate = new Date(sixMonthsAgo);
  let consecutiveGapDays = 0;

  while (currentDate <= today) {
    if (consecutiveGapDays === 0 && shouldCreateConsecutiveGap()) {
      consecutiveGapDays = Math.floor(Math.random() * 3) + 2;
    }

    if (consecutiveGapDays > 0) {
      consecutiveGapDays--;
    } else if (!shouldSkipDay()) {
      const sleepHours = getRandomSleepHours();
      const dateForEntry = new Date(currentDate);
      dateForEntry.setHours(0, 0, 0, 0);

      sleepData.push({
        date: new Date(dateForEntry),
        hours: sleepHours,
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return sleepData;
};

// Function to seed the data
async function seedSleepData() {
  try {
    console.log('[INFO] Starting to seed sleep data...');

    const sleepEntries = generateSleepData();

    for (const entry of sleepEntries) {
      const docId = generateSleepDocId(USER_ID as string, entry.date);

      await setDoc(doc(db, 'sleepEntries', docId), {
        userId: USER_ID,
        hours: entry.hours,
        date: Timestamp.fromDate(entry.date),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      console.log(`[PROGRESS] Added sleep entry for ${entry.date.toDateString()}: ${entry.hours} hours`);
    }

    console.log('[SUCCESS] Sleep data seeding completed.');
    process.exit(0);
  } catch (error) {
    console.error('[ERROR] Error seeding data:', error);
    process.exit(1);
  }
}

seedSleepData();