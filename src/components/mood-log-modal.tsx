// src/components/mood-log-modal.tsx

"use client"

import { useState } from "react"
import { setDoc, doc, Timestamp } from "firebase/firestore"
import { db } from "@/app/lib/firebase"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader, 
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Frown, Meh, Smile, SmilePlus } from "lucide-react"

interface MoodLogModalProps {
  isOpen: boolean
  onClose: () => void
  userId: string
  date?: Date
}

const generateMoodDocId = (userId: string, date: Date) => {
  const dateStr = date.toISOString().split('T')[0] // YYYY-MM-DD format
  return `${userId}_${dateStr}`
}

export function MoodLogModal({ isOpen, onClose, userId, date }: MoodLogModalProps) {
  const [score, setScore] = useState<number[]>([5])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async () => {
    setIsSubmitting(true)
    setError("")

    try {
      const logDate = date || new Date()
      logDate.setHours(0, 0, 0, 0)

      // Generate consistent document ID
      const docId = generateMoodDocId(userId, logDate)

      // Use setDoc instead of addDoc to overwrite existing entries
      await setDoc(doc(db, "moodEntries", docId), {
        userId,
        score: score[0],
        date: Timestamp.fromDate(logDate),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })

      setScore([5])
      onClose()
    } catch (error) {
      console.error("Error logging mood:", error)
      setError("Failed to log mood. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setScore([5])
    setError("")
    onClose()
  }

  const getMoodIcon = (value: number) => {
    if (value <= 2) return <Frown className="h-12 w-12 text-rose-500" data-testid="mood-icon-frown" />
    if (value <= 4) return <Frown className="h-12 w-12 text-amber-500" data-testid="mood-icon-frown" />
    if (value <= 6) return <Meh className="h-12 w-12 text-yellow-500" data-testid="mood-icon-meh" />
    if (value <= 8) return <Smile className="h-12 w-12 text-emerald-500" data-testid="mood-icon-smile" />
    return <SmilePlus className="h-12 w-12 text-green-600" data-testid="mood-icon-smile-plus" />
  }

  const getMoodLabel = (value: number) => {
    if (value <= 2) return "Very Bad"
    if (value <= 4) return "Bad"
    if (value <= 6) return "Neutral"
    if (value <= 8) return "Good"
    return "Excellent"
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Log Mood</DialogTitle>
          <DialogDescription>
            How are you feeling today? Rate your mood from 1 to 10.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-6 py-4">
          <div className="text-center flex flex-col items-center">
            <div className="mb-2 flex justify-center">{getMoodIcon(score[0])}</div>
            <div className="text-2xl font-semibold">{score[0]}/10</div>
            <div className="text-muted-foreground">{getMoodLabel(score[0])}</div>
          </div>
          
          <div className="grid gap-3">
            <Label htmlFor="mood">Mood Score</Label>
            <Slider
              id="mood"
              min={1}
              max={10}
              step={1}
              value={score}
              onValueChange={setScore}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>1</span>
              <span>5</span>
              <span>10</span>
            </div>
          </div>
          
          {error && (
            <p className="text-sm text-red-500 text-center">{error}</p>
          )}
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}