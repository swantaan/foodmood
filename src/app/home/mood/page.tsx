// src/app/home/mood/page.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '@/app/lib/firebase';
import { collection, query, where, orderBy, onSnapshot, Timestamp } from 'firebase/firestore';
import { Line, LineChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { MoodLogModal } from '@/components/mood-log-modal';
import { ArrowLeft, ArrowRight, Calendar, Frown, Meh, Smile, SmilePlus } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const moodConfig: ChartConfig = {
  score: { label: 'Score', color: '#F59E0B' },
};

type TimeRange = '7d' | '4w' | '6m' | '1y';

export default function MoodPage() {
  const [user, loading] = useAuthState(auth);
  const router = useRouter();
  const [moodData, setMoodData] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRange>('7d');
  const [dateOffset, setDateOffset] = useState(0);
  const [averageMood, setAverageMood] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  const getDateRange = () => {
    const end = new Date();
    const start = new Date();
    
    let daysToShift = 0;
    switch (timeRange) {
      case '7d':
        daysToShift = 7 * dateOffset;
        break;
      case '4w':
        daysToShift = 28 * dateOffset;
        break;
      case '6m':
        daysToShift = 180 * dateOffset;
        break;
      case '1y':
        daysToShift = 365 * dateOffset;
        break;
    }
    
    end.setDate(end.getDate() - daysToShift);
    start.setDate(start.getDate() - daysToShift);
    
    // Set range
    switch (timeRange) {
      case '7d':
        start.setDate(start.getDate() - 6);
        break;
      case '4w':
        start.setDate(start.getDate() - 27);
        break;
      case '6m':
        start.setMonth(start.getMonth() - 6);
        break;
      case '1y':
        start.setFullYear(start.getFullYear() - 1);
        break;
    }
    
    return { start, end };
  };

  const generateDateRange = (start: Date, end: Date) => {
    const dates = [];
    const current = new Date(start);
    current.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    
    while (current <= end) {
      dates.push(current.toISOString().split('T')[0]);
      current.setDate(current.getDate() + 1);
    }
    
    return dates;
  };

  useEffect(() => {
    if (!user) return;

    const { start, end } = getDateRange();
    const dates = generateDateRange(start, end);

    const moodQuery = query(
      collection(db, 'moodEntries'),
      where('userId', '==', user.uid),
      where('date', '>=', Timestamp.fromDate(start)),
      where('date', '<=', Timestamp.fromDate(end)),
      orderBy('date', 'asc')
    );

    const unsubscribe = onSnapshot(moodQuery, (snapshot) => {
      const dataMap = new Map();
      let totalScore = 0;
      let count = 0;

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        const dateStr = data.date.toDate().toISOString().split('T')[0];
        dataMap.set(dateStr, data.score);
        totalScore += data.score;
        count++;
      });

      const chartData = dates.map(date => ({
        date,
        score: dataMap.get(date) || null,
        hasData: dataMap.has(date),
      }));

      setMoodData(chartData);
      setAverageMood(count > 0 ? totalScore / count : 0);
    });

    return () => unsubscribe();
  }, [user, timeRange, dateOffset]);

  const CustomDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload.hasData) return null;
    
    return (
      <circle 
        cx={cx} 
        cy={cy} 
        r={4} 
        fill="white" 
        stroke={moodConfig.score.color} 
        strokeWidth={2}
      />
    );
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
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  const getMoodIcon = (score: number) => {
    if (score <= 2) return <Frown className="h-6 w-6 text-rose-500" />;
    if (score <= 4) return <Frown className="h-6 w-6 text-amber-500" />;
    if (score <= 6) return <Meh className="h-6 w-6 text-yellow-500" />;
    if (score <= 8) return <Smile className="h-6 w-6 text-emerald-500" />;
    return <SmilePlus className="h-6 w-6 text-green-600" />;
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

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <MoodLogModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        userId={user.uid}
      />

      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => router.push('/home')}
          className="mb-4"
        >
          &larr; Back to Dashboard
        </Button>
        
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Mood Tracking</h1>
          <Button onClick={() => setShowModal(true)}>
            Log Mood
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Mood
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              {getMoodIcon(averageMood)}
              <span className="text-2xl font-bold">
                {averageMood.toFixed(1)}/10
              </span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Days Logged
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {moodData.filter(d => d.hasData).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Current Streak
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              0 days
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Chart */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <CardTitle>Mood History</CardTitle>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handlePrevious}
              >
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
              
              <Select value={timeRange} onValueChange={(value: TimeRange) => {
                setTimeRange(value);
                setDateOffset(0);
              }}>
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
          <ChartContainer config={moodConfig} className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={moodData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value) => {
                    const date = new Date(value);
                    if (timeRange === '1y' || timeRange === '6m') {
                      return date.toLocaleDateString('en-US', { month: 'short' });
                    }
                    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  }}
                  interval={timeRange === '1y' ? 30 : timeRange === '6m' ? 15 : 'preserveStartEnd'}
                />
                <YAxis 
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  domain={[0, 10]}
                  ticks={[0, 2.5, 5, 7.5, 10]}
                />
                <ChartTooltip 
									content={<ChartTooltipContent />}
									labelFormatter={(value) => {
										const date = new Date(value + 'T00:00:00');
										return date.toLocaleDateString('en-US', { 
										weekday: 'long',
										year: 'numeric',
										month: 'long',
										day: 'numeric'
										});
									}}
								/>
                <Line
                  dataKey="score"
                  type="linear"
                  stroke={moodConfig.score.color}
                  strokeWidth={2}
                  dot={<CustomDot />}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}