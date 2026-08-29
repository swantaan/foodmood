// src/components/sleep-log-modal.tsx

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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface SleepLogModalProps {
  isOpen: boolean
  onClose: () => void
  userId: string
  date?: Date
}

// function generate consistent document ID
const generateSleepDocId = (userId: string, date: Date) => {
  const dateStr = date.toISOString().split('T')[0] // YYYY-MM-DD format
  return `${userId}_${dateStr}`
}

export function SleepLogModal({ isOpen, onClose, userId, date }: SleepLogModalProps) {
  const [hours, setHours] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async () => {
    // Validation
    const hoursNum = parseFloat(hours)
    if (isNaN(hoursNum) || hoursNum < 0 || hoursNum > 24) {
      setError("Please enter valid hours between 0 and 24")
      return
    }

    setIsSubmitting(true)
    setError("")

    try {
      const logDate = date || new Date()
      logDate.setHours(0, 0, 0, 0) // Normalize to start of day

      const docId = generateSleepDocId(userId, logDate)
      
      // Use setDoc instead of addDoc to overwrite existing entries
      await setDoc(doc(db, "sleepEntries", docId), {
        userId,
        hours: hoursNum,
        date: Timestamp.fromDate(logDate),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })

      setHours("")
      onClose()
    } catch (error) {
      console.error("Error logging sleep:", error)
      setError("Failed to log sleep. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setHours("")
    setError("")
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Log Sleep</DialogTitle>
          <DialogDescription>
            Enter the number of hours you slept last night.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="hours" className="text-right">
              Hours
            </Label>
            <Input
              id="hours"
              type="number"
              step="0.5"
              min="0"
              max="24"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="7.5"
              className="col-span-3"
              autoFocus
            />
          </div>
          {error && (
            <p className="text-sm text-red-500 text-center">{error}</p>
          )}
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !hours}>
            {isSubmitting ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}