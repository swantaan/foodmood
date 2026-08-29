// src/components/onboarding-modal.tsx

"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { doc, setDoc } from "firebase/firestore"
import { db } from "@/app/lib/firebase"
import { useAuthState } from "react-firebase-hooks/auth"
import { auth } from "@/app/lib/firebase"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

type FormData = {
  age: number
  gender: string
  weight: number
  height: number
  activityLevel: string
  bodyFatPercentage?: number
  dietaryRestrictions: string[]
}

const activityLevels = [
  { value: "sedentary", label: "Sedentary (little or no exercise)" },
  { value: "light", label: "Lightly active (1-3 days/week)" },
  { value: "moderate", label: "Moderately active (3-5 days/week)" },
  { value: "active", label: "Active (6-7 days/week)" },
  { value: "very-active", label: "Very active (twice per day)" },
]

const dietaryOptions = [
  "Vegetarian",
  "Vegan",
  "Gluten-Free",
  "Dairy-Free",
  "Nut-Free",
  "Halal",
  "Kosher",
  "None",
]

interface OnboardingModalProps {
  isOpen: boolean
  onComplete: () => void
}

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
  const [step, setStep] = useState(1)
  const [user] = useAuthState(auth)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<FormData>({
    defaultValues: {
      age: 21,
      gender: "male",
      weight: 70,
      height: 170,
      activityLevel: "moderate",
      bodyFatPercentage: undefined,
      dietaryRestrictions: [],
    },
  })

  const onSubmit = async (data: FormData) => {
    if (!user) return

    setIsSubmitting(true)
    try {
      const userRef = doc(db, "users", user.uid)
      await setDoc(userRef, {
        ...data,
        profileCompleted: true,
        updatedAt: new Date(),
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      }, { merge: true })
      onComplete()
    } catch (error) {
      console.error("Error saving profile:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const nextStep = () => {
    if (step < 3) setStep(step + 1)
  }

  const prevStep = () => {
    if (step > 1) setStep(step - 1)
  }

  const isStepValid = () => {
    const values = form.getValues()
    switch (step) {
      case 1:
        return (
          values.age >= 13 &&
          values.age <= 120 &&
          values.gender &&
          values.weight >= 20 &&
          values.weight <= 300 &&
          values.height >= 100 &&
          values.height <= 250
        )
      case 2:
        return (
          values.activityLevel &&
          (!values.bodyFatPercentage ||
            (values.bodyFatPercentage >= 3 && values.bodyFatPercentage <= 50))
        )
      case 3:
        return true
      default:
        return false
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-[500px]" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Let's get you setup!</DialogTitle>
          <DialogDescription>
            <span className="block mt-2 text-xs">Step {step} of 3</span>
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <div className="space-y-4">
            {step === 1 && (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="age"
                  rules={{
                    required: "Age is required",
                    min: { value: 13, message: "Must be at least 13" },
                    max: { value: 120, message: "Must be under 120" },
                  }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Age</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="25"
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gender"
                  rules={{ required: "Please select a gender" }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex flex-col space-y-1"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="male" id="male" />
                            <Label htmlFor="male">Male</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="female" id="female" />
                            <Label htmlFor="female">Female</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="other" id="other" />
                            <Label htmlFor="other">Other</Label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="weight"
                    rules={{
                      required: "Weight is required",
                      min: { value: 20, message: "Must be at least 20kg" },
                      max: { value: 300, message: "Must be under 300kg" },
                    }}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Weight (kg)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="70"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="height"
                    rules={{
                      required: "Height is required",
                      min: { value: 100, message: "Must be at least 100cm" },
                      max: { value: 250, message: "Must be under 250cm" },
                    }}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Height (cm)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="170"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="activityLevel"
                  rules={{ required: "Please select your activity level" }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Activity Level</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select your activity level" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {activityLevels.map((level) => (
                            <SelectItem key={level.value} value={level.value}>
                              {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="bodyFatPercentage"
                  rules={{
                    min: { value: 3, message: "Must be at least 3%" },
                    max: { value: 50, message: "Must be under 50%" },
                  }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Body Fat Percentage (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="20"
                          {...field}
                          value={field.value || ""}
                          onChange={(e) => {
                            const value = e.target.value
                            field.onChange(value ? parseFloat(value) : undefined)
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        Leave blank if you don't know your body fat percentage
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="dietaryRestrictions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dietary Restrictions</FormLabel>
                      <FormDescription>
                        Select all that apply (you can change these later)
                      </FormDescription>
                      <div className="space-y-2 mt-2">
                        {dietaryOptions.map((option) => (
                          <div key={option} className="flex items-center space-x-2">
                            <Checkbox
                              id={option}
                              checked={field.value?.includes(option)}
                              onCheckedChange={(checked) => {
                                const updated = checked
                                  ? [...(field.value || []), option]
                                  : field.value?.filter((v) => v !== option) || []
                                field.onChange(updated)
                              }}
                            />
                            <Label
                              htmlFor={option}
                              className="text-sm font-normal cursor-pointer"
                            >
                              {option}
                            </Label>
                          </div>
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <DialogFooter className="gap-2">
              {step > 1 && (
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={prevStep}
                  disabled={isSubmitting}
                >
                  Previous
                </Button>
              )}
              {step < 3 ? (
                <Button 
                  type="button" 
                  onClick={nextStep} 
                  disabled={!isStepValid()}
                >
                  Next
                </Button>
              ) : (
                <Button 
                  type="button"
                  onClick={form.handleSubmit(onSubmit)}
                  disabled={isSubmitting || !isStepValid()}
                >
                  {isSubmitting ? "Saving..." : "Complete Setup"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  )
}