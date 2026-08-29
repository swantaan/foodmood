"use client";

import { useEffect, useState } from "react";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { auth, db } from "@/app/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";

interface MacroData {
  value: number;
  unit: string;
}

interface FoodEntry {
  id: string;
  food: string;
  date: any; // Firestore Timestamp
  macros?: Record<string, MacroData>;
}

export default function FoodHistory() {
  const [user] = useAuthState(auth);
  const [foodEntries, setFoodEntries] = useState<FoodEntry[]>([]);

  useEffect(() => {
    if (!user) return;

    const fetchFoods = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const foodsRef = collection(db, "foods");
      const q = query(
        foodsRef,
        where("userId", "==", user.uid),
        where("date", ">=", today),
        orderBy("date", "desc")
      );

      const snapshot = await getDocs(q);
      const entries = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as FoodEntry[];

      setFoodEntries(entries);
    };

    fetchFoods();
  }, [user]);

  // Calculate daily totals
  const dailyTotals = foodEntries.reduce((totals, entry) => {
    if (!entry.macros) return totals;

    for (const [macro, data] of Object.entries(entry.macros)) {
      totals[macro] = (totals[macro] || 0) + (data as MacroData).value;
    }
    return totals;
  }, {} as Record<string, number>);

  return (
    <div>
      <h2>Food History</h2>
      {foodEntries.length === 0 ? (
        <p>No food logged today.</p>
      ) : (
        <div>
          {foodEntries.map((entry) => (
            <div key={entry.id} style={{ marginBottom: "12px" }}>
              <p>
                <strong>{entry.food}</strong> —{" "}
                {entry.date?.toDate().toLocaleString()}
              </p>
              {entry.macros && (
                <ul style={{ margin: "4px 0 0 16px" }}>
                  {Object.entries(entry.macros).map(([macro, data]) => (
                    <li key={macro}>
                      {macro}: {(data as MacroData).value}{" "}
                      {(data as MacroData).unit}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <hr style={{ margin: "16px 0" }} />

          <h3>Daily Totals</h3>
          <ul>
            {Object.entries(dailyTotals).map(([macro, total]) => (
              <li key={macro}>
                {macro}: {total.toFixed(2)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
