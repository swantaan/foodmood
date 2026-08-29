// src/app/home/sleep/page.tsx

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
import { SleepLogModal } from '@/components/sleep-log-modal';
import { ArrowLeft, ArrowRight, Calendar } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const sleepConfig: ChartConfig = {
  hours: { label: 'Hours', color: '#3B82F6' },
};

type TimeRange = '7d' | '4w' | '6m' | '1y';

export default function SleepPage() {
  const [user, loading] = useAuthState(auth);
  const router = useRouter();
  const [sleepData, setSleepData] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRange>('7d');
  const [dateOffset, setDateOffset] = useState(0); // How many periods to shift back
  const [averageSleep, setAverageSleep] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  // Calculate date range based on timeRange and offset
  const getDateRange = () => {
    const end = new Date();
    const start = new Date();
    
    // Apply offset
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
    
    // Set range - Modified to include today's date
    switch (timeRange) {
      case '7d':
        start.setDate(start.getDate() - 6); // Changed from -7 to -6 to include today
        break;
      case '4w':
        start.setDate(start.getDate() - 27); // Changed from -28 to -27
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

  // Generate all dates in range for chart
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

  // Fetch sleep data
  useEffect(() => {
    if (!user) return;

    const { start, end } = getDateRange();
    const dates = generateDateRange(start, end);

    const sleepQuery = query(
      collection(db, 'sleepEntries'),
      where('userId', '==', user.uid),
      where('date', '>=', Timestamp.fromDate(start)),
      where('date', '<=', Timestamp.fromDate(end)),
      orderBy('date', 'asc')
    );

    const unsubscribe = onSnapshot(sleepQuery, (snapshot) => {
      const dataMap = new Map();
      let totalHours = 0;
      let count = 0;

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        const dateStr = data.date.toDate().toISOString().split('T')[0];
        dataMap.set(dateStr, data.hours);
        totalHours += data.hours;
        count++;
      });

      const chartData = dates.map(date => ({
        date,
        hours: dataMap.get(date) || null,
        hasData: dataMap.has(date),
      }));

      setSleepData(chartData);
      setAverageSleep(count > 0 ? totalHours / count : 0);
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
        stroke={sleepConfig.hours.color} 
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
      <SleepLogModal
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
          ← Back to Dashboard
        </Button>
        
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Sleep Tracking</h1>
          <Button onClick={() => setShowModal(true)}>
            Log Sleep
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Sleep
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {averageSleep.toFixed(1)} hours
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Nights Logged
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {sleepData.filter(d => d.hasData).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Sleep Goal
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              8 hours
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Chart */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <CardTitle>Sleep History</CardTitle>
            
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
          <ChartContainer config={sleepConfig} className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sleepData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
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
                  domain={[0, 12]}
                  ticks={[0, 4, 8, 12]}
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
                  dataKey="hours"
                  type="linear"
                  stroke={sleepConfig.hours.color}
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