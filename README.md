# FoodMood

FoodMood is a modern, full-stack health and wellness web application designed to help users track and analyze the relationship between their nutrition, mood states, and sleep patterns. By centralizing daily logs and visualizing multidimensional trends over time, FoodMood empowers individuals to identify lifestyle habits that affect their mental and physical wellbeing.

---

## Key Features

- **Nutritional Logging**: Record meals, ingredient details, serving weights, and meal timestamps with an intuitive interface.
- **Mood Tracking**: Log daily subjective wellbeing ratings (1-10 scale) with visual indicators and track mood changes across days, weeks, or months.
- **Sleep Pattern Analytics**: Monitor nightly sleep duration and identify consistency trends across custom time windows (7 days, 4 weeks, 6 months, 1 year).
- **Interactive Visualizations**: High-performance time-series charts powered by Recharts to inspect metric correlations and historical trends.
- **Interactive Data Tables**: Advanced data tables featuring sorting, column filtering, column reordering, and responsive pagination.
- **Secure Authentication**: Firebase Authentication with Google Sign-In and isolated per-user Firestore security scopes.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router, React Server Components) |
| Language | TypeScript (Strict Mode) |
| UI & Styling | Tailwind CSS, Radix UI primitives, shadcn/ui |
| Charts & Data | Recharts, TanStack Table v8, dnd-kit |
| Icons | Lucide React, Tabler Icons |
| Backend & Database | Firebase Firestore, Firebase Authentication |
| Testing | Jest, React Testing Library, ts-node |

---

## Project Structure

```text
foodmood/
├── scripts/                      # Utility and database seeding scripts
│   ├── seedMoodData.ts           # Demo mood data generator
│   └── seedSleepData.ts          # Demo sleep data generator
├── src/
│   ├── app/                      # Next.js App Router routes and pages
│   │   ├── home/                 # Main user dashboard
│   │   │   ├── food/             # Food logging and history
│   │   │   ├── mood/             # Mood analytics and entry
│   │   │   └── sleep/            # Sleep analytics and entry
│   │   ├── lib/                  # Client-side Firebase configuration
│   │   ├── login/                # Google OAuth login interface
│   │   ├── globals.css           # Design tokens and Tailwind configuration
│   │   ├── layout.tsx            # Global HTML root layout
│   │   └── page.tsx              # Root entrypoint and redirect handler
│   ├── components/               # Application-level UI components
│   │   ├── ui/                   # Reusable base UI elements (buttons, dialogs, charts)
│   │   ├── app-sidebar.tsx       # Main dashboard navigation sidebar
│   │   ├── chart-area-interactive.tsx # Interactive time-series visualizer
│   │   ├── data-table.tsx        # Advanced data table with DnD
│   │   ├── mood-log-modal.tsx    # Modal dialog for rating mood
│   │   └── sleep-log-modal.tsx   # Modal dialog for logging sleep
│   ├── hooks/                    # Custom React hooks (e.g. use-mobile)
│   ├── lib/                      # Shared utilities and class transformers
│   └── __tests__/                # Unit and component test suites
├── .env.example                  # Environment variables template
├── jest.config.js                # Test runner configuration
├── next.config.mjs               # Next.js build configuration
├── package.json                  # Dependencies and execution scripts
├── postcss.config.mjs            # PostCSS configuration
├── tsconfig.json                 # TypeScript compiler configuration
└── README.md                     # Project documentation
```

---

## Getting Started

### Prerequisites

Ensure you have the following installed on your local environment:

- Node.js (v20.x or later recommended)
- npm, yarn, or pnpm
- A Google Firebase account with a Firestore project

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/foodmood.git
cd foodmood
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the root directory by copying `.env.example`:

```bash
cp .env.example .env.local
```

Populate `.env.local` with your Firebase project credentials:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_firebase_app_id
```

---

## Firebase Setup Guide

1. Navigate to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Under **Build > Authentication**, enable **Google** sign-in provider.
3. Under **Build > Firestore Database**, create a Cloud Firestore database in production mode.
4. Set up security rules in Firestore:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /foodEntries/{entryId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
    }
    match /moodEntries/{entryId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
    }
    match /sleepEntries/{entryId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
    }
  }
}
```

---

## Seeding Demo Data

To populate sample mood and sleep entries for historical analysis:

1. Obtain your Firebase User UID from the Firebase Console (or log in via the app and copy your UID).
2. Set the `SEED_USER_ID` environment variable in `.env.local`:

```env
SEED_USER_ID=your_firebase_user_uid
```

3. Run the seed scripts:

```bash
# Seed 6 months of demo mood entries
npm run seed:mood

# Seed 6 months of demo sleep entries
npm run seed:sleep
```

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the Next.js development server at `http://localhost:3000` |
| `npm run build` | Compiles the production build |
| `npm run start` | Runs the production build server |
| `npm run lint` | Runs ESLint to check for syntax and styling issues |
| `npm test` | Runs Jest unit and component test suites |
| `npm run test:watch` | Runs Jest in interactive watch mode |
| `npm run test:coverage` | Generates a test code coverage report |
| `npm run seed:mood` | Populates Firestore with synthetic mood history |
| `npm run seed:sleep` | Populates Firestore with synthetic sleep history |

---

## Security and Privacy

- **No Hardcoded Secrets**: All API keys and environment variables are externalized into `.env.local` and ignored via `.gitignore`.
- **Public Git Safety**: Before pushing to public version control, ensure that `.env`, `.env.local`, and any local credentials remain uncommitted.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
