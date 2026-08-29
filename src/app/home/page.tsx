// src/app/home/page.tsx

"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "../lib/firebase";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
  addDoc,
} from "firebase/firestore";
import { Line, LineChart, CartesianGrid, XAxis, YAxis, Dot } from "recharts";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsMobile } from "@/hooks/use-mobile";
import { OnboardingModal } from "@/components/user-metric-modal";
import { SleepLogModal } from "@/components/sleep-log-modal";
import { MoodLogModal } from "@/components/mood-log-modal";

const sleepConfig: ChartConfig = {
  hours: { label: "Hours", color: "#3B82F6" },
};

const moodConfig: ChartConfig = {
  score: { label: "Score", color: "#F59E0B" },
};

interface DataPoint {
  date: string;
  value: number | null;
  hasData: boolean;
  hours?: number | null;
  score?: number | null;
  dayName: string;
  shortDate: string;
}

// MacroRings component for the home page
const MacroRings = ({ foodData }: { foodData: any[] }) => {
  const [hoveredRing, setHoveredRing] = useState<string | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  // Targets
  const targets = {
    calories: 2500,
    fat: Math.round((2500 * 0.3) / 9), // 30% of calories, 9 kcal per gram
    protein: Math.round((2500 * 0.3) / 4), // 30% of calories, 4 kcal per gram
    carbs: Math.round((2500 * 0.4) / 4), // 40% of calories, 4 kcal per gram
  };

  // Get today's entries
  const getTodaysEntries = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return foodData.filter((entry) => {
      const entryDate = new Date(entry.date);
      return entryDate >= today && entryDate < tomorrow;
    });
  };

  // Calculate daily totals
  const calculateDailyTotals = (entries: any[]) => {
    return entries.reduce(
      (totals, entry) => {
        if (!entry.macros) return totals;

        for (const [macro, data] of Object.entries(entry.macros)) {
          const macroData = data as { value: number; unit: string };
          totals[macro] = (totals[macro] || 0) + macroData.value;
        }
        return totals;
      },
      {} as Record<string, number>
    );
  };

  const todaysEntries = getTodaysEntries();
  const dailyTotals = calculateDailyTotals(todaysEntries);

  const current = {
    calories: dailyTotals.Calories || 0,
    fat: dailyTotals.Fat || 0,
    protein: dailyTotals.Protein || 0,
    carbs: dailyTotals.Carbs || 0,
  };

  const percentages = {
    calories: (current.calories / targets.calories) * 100,
    fat: (current.fat / targets.fat) * 100,
    protein: (current.protein / targets.protein) * 100,
    carbs: (current.carbs / targets.carbs) * 100,
  };

  const size = 200;
  const center = size / 2;
  const strokeWidth = 12;
  const gap = 4;

  // Ring radii (from inner to outer)
  const radii = {
    fat: 40,
    protein: 40 + strokeWidth + gap,
    carbs: 40 + 2 * (strokeWidth + gap),
    calories: 40 + 3 * (strokeWidth + gap),
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMousePosition({ 
      x: e.clientX - rect.left, 
      y: e.clientY - rect.top 
    });
  };

  const getTooltipContent = (ring: string) => {
    switch (ring) {
      case 'fat':
        return `Fat: ${current.fat.toFixed(1)}g / ${targets.fat}g (${percentages.fat.toFixed(1)}%)`;
      case 'protein':
        return `Protein: ${current.protein.toFixed(1)}g / ${targets.protein}g (${percentages.protein.toFixed(1)}%)`;
      case 'carbs':
        return `Carbs: ${current.carbs.toFixed(1)}g / ${targets.carbs}g (${percentages.carbs.toFixed(1)}%)`;
      case 'calories':
        return `Calories: ${current.calories.toFixed(0)} / ${targets.calories} kcal (${percentages.calories.toFixed(1)}%)`;
      default:
        return '';
    }
  };

  const renderRing = (name: string, radius: number, percentage: number, gradient: string, bgColor: string) => {
    const circumference = 2 * Math.PI * radius;
    
    // For main ring, cap at 100%
    const mainPercentage = Math.min(percentage, 100);
    const mainStrokeDasharray = circumference;
    const mainStrokeDashoffset = circumference * (1 - mainPercentage / 100);
    
    // For overlap ring (anything over 100%)
    const overlapPercentage = Math.max(0, percentage - 100);
    const overlapStrokeDashoffset = circumference * (1 - overlapPercentage / 100);
    
    return (
      <g key={name}>
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={bgColor}
          strokeWidth={strokeWidth}
        />
        
        {/* Main progress circle (up to 100%) */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradient})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={mainStrokeDasharray}
          strokeDashoffset={mainStrokeDashoffset}
          className="cursor-pointer transition-all duration-300"
          onMouseEnter={() => setHoveredRing(name)}
          onMouseLeave={() => setHoveredRing(null)}
        />
        
        {/* Overlap circle for values over 100% */}
        {percentage > 100 && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={`url(#${gradient})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={mainStrokeDasharray}
            strokeDashoffset={overlapStrokeDashoffset}
            opacity="0.6"
            className="cursor-pointer"
            onMouseEnter={() => setHoveredRing(name)}
            onMouseLeave={() => setHoveredRing(null)}
          />
        )}
      </g>
    );
  };

  return (
    <div className="relative flex items-center justify-center h-[200px]">
      <svg width={size} height={size} className="transform -rotate-90" onMouseMove={handleMouseMove}>
        {/* Define gradients */}
        <defs>
          <linearGradient id="fatGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
          <linearGradient id="proteinGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
          <linearGradient id="carbsGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="50%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#1e40af" />
          </linearGradient>
          <linearGradient id="caloriesGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9ca3af" />
            <stop offset="50%" stopColor="#6b7280" />
            <stop offset="100%" stopColor="#374151" />
          </linearGradient>
        </defs>

        {/* Render rings */}
        {renderRing('fat', radii.fat, percentages.fat, 'fatGradient', '#fef3c7')}
        {renderRing('protein', radii.protein, percentages.protein, 'proteinGradient', '#fed7aa')}
        {renderRing('carbs', radii.carbs, percentages.carbs, 'carbsGradient', '#dbeafe')}
        {renderRing('calories', radii.calories, percentages.calories, 'caloriesGradient', '#f3f4f6')}
      </svg>

      {/* Tooltip */}
      {hoveredRing && (
        <div
          className="absolute bg-black text-white text-xs px-2 py-1 rounded shadow-lg pointer-events-none z-10 whitespace-nowrap"
          style={{
            left: mousePosition.x + 10,
            top: mousePosition.y - 30,
          }}
        >
          {getTooltipContent(hoveredRing)}
        </div>
      )}
    </div>
  );
};

export default function HomeDashboard() {
  const isMobile = useIsMobile();
  const [user, loading] = useAuthState(auth);
  const router = useRouter();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  // Data states
  const [sleepData, setSleepData] = useState<DataPoint[]>([]);
  const [moodData, setMoodData] = useState<DataPoint[]>([]);
  const [foodData, setFoodData] = useState<any[]>([]);

  // Modal states
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showMoodModal, setShowMoodModal] = useState(false);
  const [showFoodModal, setShowFoodModal] = useState(false);

  // Food modal states
  const [foodInput, setFoodInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedFood, setSelectedFood] = useState<any | null>(null);
  const [foodAmount, setFoodAmount] = useState<number>(100); // default 100g

  // Check authentication
  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  // Check profile completion
  useEffect(() => {
    const checkProfileCompletion = async () => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          const userData = userDoc.data();

          if (!userData?.profileCompleted) {
            setShowOnboarding(true);
          }
        } catch (error) {
          console.error("Error checking profile:", error);
        } finally {
          setProfileLoading(false);
        }
      }
    };

    if (user) {
      checkProfileCompletion();
    }
  }, [user]);

  // Generate last 7 days for chart (including today)
  const getLast7Days = () => {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);

      // Create dateStr without timezone conversion //TODO?
      const dateStr = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, "0")}-${date.getDate().toString().padStart(2, "0")}`;
      // Get day name (Mon, Tue, etc.)
      const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
      // Get formatted date (DD/MM)
      const day = date.getDate().toString().padStart(2, "0");
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const shortDate = `${day}/${month}`;

      days.push({
        dateStr,
        dayName,
        shortDate,
        fullDate: date,
      });
    }

    return days;
  };

  // Food search handler
  const handleSearchFood = async () => {
    if (!foodInput.trim()) return;

    try {
      const API_KEY = process.env.NEXT_PUBLIC_USDA_API_KEY;
      const res = await fetch(
        `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(
          foodInput.trim()
        )}&api_key=${API_KEY}`
      );
      const data = await res.json();
      setSearchResults(data.foods || []);
    } catch (err) {
      console.error("Search failed:", err);
    }
  };

  // Food submission handler
  const handleSubmitFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !foodInput.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const macrosWantedMap: Record<string, string> = {
        Energy: "Calories",
        Protein: "Protein",
        "Total lipid (fat)": "Fat",
        "Carbohydrate, by difference": "Carbs",
        "Sugars, Total": "Sugar",
        "Total Sugars": "Sugar",
        "Fiber, total dietary": "Fiber",
      };

      // Create an object with default 0 values for all macros
      const macros: Record<string, { value: number; unit: string }> = {
        Calories: { value: 0, unit: "KCAL" },
        Protein: { value: 0, unit: "G" },
        Fat: { value: 0, unit: "G" },
        Carbs: { value: 0, unit: "G" },
        Sugar: { value: 0, unit: "G" },
        Fiber: { value: 0, unit: "G" },
      };

      const scalingFactor = foodAmount / 100;

      // Fill in available nutrient values from API
      selectedFood.foodNutrients.forEach((n: any) => {
        const mappedName = macrosWantedMap[n.nutrientName];
        if (mappedName) {
          macros[mappedName] = {
            value: n.value * scalingFactor,
            unit: n.unitName,
          };
        }
      });

      // 4. Store in Firestore
      await addDoc(collection(db, "foodEntries"), {
        userId: user.uid,
        food: selectedFood.description,
        date: Timestamp.now(),
        createdAt: Timestamp.now(),
        amount: foodAmount,
        macros, // store macros object
      });

      setFoodInput("");
      setShowFoodModal(false);
      setSearchResults([]);
      setSelectedFood(null);
    } catch (error) {
      console.error("Error logging food:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Fetch real-time data from Firestore
  useEffect(() => {
    if (!user) return;

    const last7Days = getLast7Days();
    const startDate = last7Days[0].fullDate;
    const endDate = new Date(last7Days[last7Days.length - 1].fullDate);
    endDate.setHours(23, 59, 59, 999);

    // Sleep data listener
    const sleepQuery = query(
      collection(db, "sleepEntries"),
      where("userId", "==", user.uid),
      where("date", ">=", Timestamp.fromDate(startDate)),
      where("date", "<=", Timestamp.fromDate(endDate)),
      orderBy("date", "asc")
    );

    const unsubscribeSleep = onSnapshot(sleepQuery, (snapshot) => {
      const dataMap = new Map();
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        const firebaseDate = data.date.toDate();
        const dateStr = `${firebaseDate.getFullYear()}-${(firebaseDate.getMonth() + 1).toString().padStart(2, "0")}-${firebaseDate.getDate().toString().padStart(2, "0")}`;
        dataMap.set(dateStr, data.hours);
      });

      const chartData = last7Days.map(({ dateStr, dayName, shortDate }) => ({
        date: dateStr,
        value: dataMap.get(dateStr) || null,
        hasData: dataMap.has(dateStr),
        hours: dataMap.get(dateStr) || null,
        dayName,
        shortDate,
      }));

      setSleepData(chartData);
    });

    // Mood data listener
    const moodQuery = query(
      collection(db, "moodEntries"),
      where("userId", "==", user.uid),
      where("date", ">=", Timestamp.fromDate(startDate)),
      where("date", "<=", Timestamp.fromDate(endDate)),
      orderBy("date", "asc")
    );

    const unsubscribeMood = onSnapshot(moodQuery, (snapshot) => {
      const dataMap = new Map();
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        const firebaseDate = data.date.toDate();
        const dateStr = `${firebaseDate.getFullYear()}-${(firebaseDate.getMonth() + 1).toString().padStart(2, "0")}-${firebaseDate.getDate().toString().padStart(2, "0")}`;
        dataMap.set(dateStr, data.score);
      });

      const chartData = last7Days.map(({ dateStr, dayName, shortDate }) => ({
        date: dateStr,
        value: dataMap.get(dateStr) || null,
        hasData: dataMap.has(dateStr),
        score: dataMap.get(dateStr) || null,
        dayName,
        shortDate,
      }));

      setMoodData(chartData);
    });

    // Food data listener - fetch all entries for today's calculations
    const foodQuery = query(
      collection(db, "foodEntries"),
      where("userId", "==", user.uid),
      orderBy("date", "desc")
    );

    const unsubscribeFood = onSnapshot(foodQuery, (snapshot) => {
      const entries = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date.toDate(),
      }));
      setFoodData(entries);
    });

    return () => {
      unsubscribeSleep();
      unsubscribeMood();
      unsubscribeFood();
    };
  }, [user]);

  const handleOnboardingComplete = () => {
    setShowOnboarding(false);
    window.location.reload();
  };

  // Custom dot component to show only on data points
  const CustomDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload.hasData) return null;

    return (
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill="white"
        stroke={props.stroke || "#3B82F6"}
        strokeWidth={2}
      />
    );
  };

  // Custom tick component for two-line labels
  const CustomXAxisTick = (props: any) => {
    const { x, y, payload } = props;
    const data = payload.value;

    // Find the corresponding data point to get day name and date
    const sleepDataPoint = sleepData.find((d) => d.date === data);
    const moodDataPoint = moodData.find((d) => d.date === data);
    const dataPoint = sleepDataPoint || moodDataPoint;

    if (!dataPoint) return null;

    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={0}
          y={0}
          dy={16}
          textAnchor="middle"
          fill="#666"
          fontSize="12"
          fontWeight="500"
        >
          {dataPoint.dayName}
        </text>
        <text
          x={0}
          y={16}
          dy={16}
          textAnchor="middle"
          fill="#999"
          fontSize="11"
        >
          {dataPoint.shortDate}
        </text>
      </g>
    );
  };

  // Show loading spinner while checking auth and profile
  if (loading || profileLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <>
      <OnboardingModal
        isOpen={showOnboarding}
        onComplete={handleOnboardingComplete}
      />

      <SleepLogModal
        isOpen={showSleepModal}
        onClose={() => setShowSleepModal(false)}
        userId={user.uid}
      />

      <MoodLogModal
        isOpen={showMoodModal}
        onClose={() => setShowMoodModal(false)}
        userId={user.uid}
      />

      {/* Food Log Modal */}
      <Dialog open={showFoodModal} onOpenChange={setShowFoodModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log Food</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitFood} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="food-input">What did you eat?</Label>
              <div className="flex gap-2">
                <Input
                  id="food-input"
                  type="text"
                  placeholder="Enter food name..."
                  value={foodInput}
                  onChange={(e) => setFoodInput(e.target.value)}
                  required
                />
                <Button type="button" onClick={handleSearchFood}>
                  Search
                </Button>
              </div>
            </div>

            {/* Amount input */}
            <div className="space-y-2">
              <Label htmlFor="food-amount">Amount (grams)</Label>
              <Input
                id="food-amount"
                type="number"
                min="1"
                value={foodAmount}
                onChange={(e) => setFoodAmount(Number(e.target.value))}
                required
              />
            </div>

            {/* Results list */}
            {searchResults.length > 0 && (
              <div className="space-y-2 max-h-64 overflow-y-auto border rounded p-2">
                <Label>Search Results:</Label>
                {searchResults.map((food) => {
                  // Extract a few key nutrients to preview
                  const macrosWantedMap: Record<string, string> = {
                    Energy: "Calories",
                    Protein: "Protein",
                    "Total lipid (fat)": "Fat",
                    "Carbohydrate, by difference": "Carbs",
                  };

                  const previewMacros: Record<string, string> = {};
                  food.foodNutrients.forEach((n: any) => {
                    const mapped = macrosWantedMap[n.nutrientName];
                    if (mapped && !previewMacros[mapped]) {
                      previewMacros[mapped] = `${n.value}${n.unitName}`;
                    }
                  });

                  return (
                    <div
                      key={food.fdcId}
                      className={`p-3 rounded border mb-2 cursor-pointer transition ${
                        selectedFood?.fdcId === food.fdcId
                          ? "border-blue-500 bg-blue-50"
                          : "border-muted"
                      }`}
                      onClick={() => setSelectedFood(food)}
                    >
                      <div className="font-medium">{food.description}</div>
                      <div className="text-xs text-muted-foreground">
                        {Object.entries(previewMacros).map(([k, v]) => (
                          <span key={k} className="mr-3">
                            {k}: {v}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowFoodModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || !selectedFood}>
                {isSubmitting ? "Logging..." : "Log Food"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-4 p-4">
              <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-3">
                {/* Sleep Card */}
                <Card
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("button")) {
                      router.push("/home/sleep");
                    }
                  }}
                >
                  <CardHeader>
                    <CardTitle>Sleep</CardTitle>
                    <CardDescription>Last 7 days</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ChartContainer
                      config={sleepConfig}
                      className="h-[200px] w-full"
                    >
                      <LineChart
                        data={sleepData}
                        margin={{ left: 20, right: 20, top: 5, bottom: 40 }}
                      >
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis
                          dataKey="date"
                          tickLine={false}
                          axisLine={true}
                          tickMargin={10}
                          interval={0}
                          height={20}
                          tick={<CustomXAxisTick />}
                        />
                        <YAxis
                          hide
                          interval={0}
                          ticks={Array.from(
                            {
                              length:
                                Math.ceil(
                                  Math.max(
                                    ...sleepData.map((d) => d.hours || 0)
                                  )
                                ) + 1,
                            },
                            (_, i) => i
                          )}
                          domain={[
                            0,
                            Math.max(
                              1,
                              Math.max(...sleepData.map((d) => d.hours || 0))
                            ),
                          ]}
                        />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Line
                          dataKey="hours"
                          type="linear"
                          stroke={sleepConfig.hours.color}
                          strokeWidth={2}
                          dot={<CustomDot stroke={sleepConfig.hours.color} />}
                        />
                      </LineChart>
                    </ChartContainer>
                    <Button
                      className="mt-4 w-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowSleepModal(true);
                      }}
                    >
                      Log Sleep
                    </Button>
                  </CardContent>
                </Card>

                {/* Food Card with Ring Chart */}
                <Card
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("button")) {
                      router.push("/home/food");
                    }
                  }}
                >
                  <CardHeader>
                    <CardTitle>Food</CardTitle>
                    <CardDescription>Today</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <MacroRings foodData={foodData} />
                    <Button
                      className="mt-4 w-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowFoodModal(true);
                      }}
                    >
                      Log Food
                    </Button>
                  </CardContent>
                </Card>

                {/* Mood Card */}
                <Card
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("button")) {
                      router.push("/home/mood");
                    }
                  }}
                >
                  <CardHeader>
                    <CardTitle>Mood</CardTitle>
                    <CardDescription>Last 7 days</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ChartContainer
                      config={moodConfig}
                      className="h-[200px] w-full"
                    >
                      <LineChart
                        data={moodData}
                        margin={{ left: 20, right: 20, top: 5, bottom: 40 }}
                      >
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis
                          dataKey="date"
                          tickLine={false}
                          axisLine={true}
                          tickMargin={10}
                          interval={0}
                          height={20}
                          tick={<CustomXAxisTick />}
                        />
                        <YAxis
                          hide
                          interval={0}
                          ticks={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
                          domain={[0, 10]}
                        />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Line
                          dataKey="score"
                          type="linear"
                          stroke={moodConfig.score.color}
                          strokeWidth={2}
                          dot={<CustomDot stroke={moodConfig.score.color} />}
                        />
                      </LineChart>
                    </ChartContainer>
                    <Button
                      className="mt-4 w-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowMoodModal(true);
                      }}
                    >
                      Log Mood
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </>
  );
}