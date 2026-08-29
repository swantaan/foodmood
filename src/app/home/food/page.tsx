// src/app/home/food/page.tsx

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "@/app/lib/firebase";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp,
  addDoc,
} from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, ArrowRight, Calendar } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type TimeRange = "7d" | "4w" | "6m" | "1y";

export default function FoodPage() {
  const [user, loading] = useAuthState(auth);
  const router = useRouter();
  const [foodData, setFoodData] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRange>("7d");
  const [dateOffset, setDateOffset] = useState(0);
  const [foodInput, setFoodInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedFood, setSelectedFood] = useState<any | null>(null);

  const [foodAmount, setFoodAmount] = useState<number>(100); // default 100g

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const getDateRange = () => {
    const end = new Date();
    const start = new Date();

    let daysToShift = 0;
    switch (timeRange) {
      case "7d":
        daysToShift = 7 * dateOffset;
        break;
      case "4w":
        daysToShift = 28 * dateOffset;
        break;
      case "6m":
        daysToShift = 180 * dateOffset;
        break;
      case "1y":
        daysToShift = 365 * dateOffset;
        break;
    }

    end.setDate(end.getDate() - daysToShift);
    start.setDate(start.getDate() - daysToShift);

    // Set range
    switch (timeRange) {
      case "7d":
        start.setDate(start.getDate() - 6);
        break;
      case "4w":
        start.setDate(start.getDate() - 27);
        break;
      case "6m":
        start.setMonth(start.getMonth() - 6);
        break;
      case "1y":
        start.setFullYear(start.getFullYear() - 1);
        break;
    }

    return { start, end };
  };

  useEffect(() => {
    if (!user) return;

    const { start, end } = getDateRange();

    const foodQuery = query(
      collection(db, "foodEntries"),
      where("userId", "==", user.uid),
      where("date", ">=", Timestamp.fromDate(start)),
      where("date", "<=", Timestamp.fromDate(end)),
      orderBy("date", "desc")
    );

    const unsubscribe = onSnapshot(foodQuery, (snapshot) => {
      const entries = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date.toDate(),
      }));

      setFoodData(entries);
    });

    return () => unsubscribe();
  }, [user, timeRange, dateOffset]);

  const handleSubmitFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedFood || isSubmitting) return;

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

      const macros: Record<string, { value: number; unit: string }> = {
        Calories: { value: 0, unit: "KCAL" },
        Protein: { value: 0, unit: "G" },
        Fat: { value: 0, unit: "G" },
        Carbs: { value: 0, unit: "G" },
        Sugar: { value: 0, unit: "G" },
        Fiber: { value: 0, unit: "G" },
      };

      const scalingFactor = foodAmount / 100;

      selectedFood.foodNutrients.forEach((n: any) => {
        const mappedName = macrosWantedMap[n.nutrientName];
        if (mappedName) {
          macros[mappedName] = {
            value: n.value * scalingFactor,
            unit: n.unitName,
          };
        }
      });

      await addDoc(collection(db, "foodEntries"), {
        userId: user.uid,
        food: selectedFood.description,
        date: Timestamp.now(),
        createdAt: Timestamp.now(),
        amount: foodAmount,
        macros,
      });

      setFoodInput("");
      setSearchResults([]);
      setSelectedFood(null);
      setShowModal(false);

    } catch (error) {
      console.error("Error logging food:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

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

  const handlePrevious = () => {
    setDateOffset(dateOffset + 1);
  };

  const handleNext = () => {
    if (dateOffset > 0) {
      setDateOffset(dateOffset - 1);
    }
  };

  const formatDateLabel = () => {
    const { start, end } = getDateRange();
    return `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  };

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

  // Calculate daily macro totals for today's entries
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const todaysEntries = getTodaysEntries();
  const uniqueFoods = new Set(foodData.map((entry) => entry.food)).size;
  const dailyTotals = calculateDailyTotals(todaysEntries);

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      {/* Food Log Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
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
                onClick={() => setShowModal(false)}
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

      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => router.push("/home")}
          className="mb-4"
        >
          ← Back to Dashboard
        </Button>

        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Food Tracking</h1>
          <Button onClick={() => setShowModal(true)}>Log Food</Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Todays Entries
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todaysEntries.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Entries
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{foodData.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Unique Foods
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{uniqueFoods}</div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Totals */}
      <Card className="mt-6 mb-6">
        <CardHeader>
          <CardTitle>Today's Macros</CardTitle>
        </CardHeader>
        <CardContent>
          {Object.keys(dailyTotals).length === 0 ? (
            <div className="text-muted-foreground">No entries today.</div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {Object.entries(dailyTotals).map(([macro, total]) => (
                <div
                  key={macro}
                  className="p-3 rounded bg-muted/50 text-center"
                >
                  <div className="text-sm text-muted-foreground">{macro}</div>
                  <div className="font-bold">
                    {(total as number).toFixed(1)}
                    {macro === "Calories" ? " kcal" : " g"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Food History */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <CardTitle>Food History</CardTitle>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={handlePrevious}>
                <ArrowLeft className="h-4 w-4" />
              </Button>

              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium min-w-[200px] text-center">
                  {formatDateLabel()}
                </span>
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={handleNext}
                disabled={dateOffset === 0}
              >
                <ArrowRight className="h-4 w-4" />
              </Button>

              <Select
                value={timeRange}
                onValueChange={(value: TimeRange) => {
                  setTimeRange(value);
                  setDateOffset(0);
                }}
              >
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Week</SelectItem>
                  <SelectItem value="4w">4 Weeks</SelectItem>
                  <SelectItem value="6m">6 Months</SelectItem>
                  <SelectItem value="1y">Year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {foodData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No food entries found for this time period.
              </div>
            ) : (
              foodData.map((entry) => (
                <div key={entry.id} className="p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium">
                      {entry.food} <span className="text-sm text-muted-foreground">({entry.amount}g)</span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {entry.date.toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>

                  {entry.macros && Object.keys(entry.macros).length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 mt-2">
                      {Object.entries(entry.macros).map(([macro, data]) => {
                        const macroData = data as {
                          value: number;
                          unit: string;
                        };
                        return (
                          <div
                            key={macro}
                            className="text-xs bg-background/60 p-2 rounded"
                          >
                            <div className="font-medium text-muted-foreground">
                              {macro.replace(/,.*/, "")}
                            </div>
                            <div className="font-semibold">
                              {macroData.value.toFixed(1)}
                              {macroData.unit}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
