# Varahi 🛡️ — Full-Stack AI Women Safety Assistant

Varahi is an industry-grade, full-stack, AI-powered women's safety platform built to assist users during critical situations and general transit. It features multi-turn conversational guidance, intelligent distress detection, real-time GPS coordinates propagation, nearby services mapping, anonymous citizen safety reporting, and a responsive Operations Command Center.

This repository serves as a production-quality platform following clean-architecture standards.

---

## 🏗️ System Architecture

SafeGuard AI implements a robust decoupled full-stack model:

```
                  ┌─────────────────────────────────┐
                  │        React.js Frontend        │
                  │   (HTML5, Web Speech STT/TTS)   │
                  └────────────────┬────────────────┘
                                   │
                                   ▼ HTTP REST Requests
                  ┌─────────────────────────────────┐
                  │       Node/Express Server       │
                  │   (Auth, SOS logic, DB Proxy)   │
                  └────────┬───────────────┬────────┘
                           │               │
                           ▼               ▼ RAG Query Context
        ┌────────────────────┐   ┌───────────────────────────┐
        │  Local JSON File   │   │     Google Gemini AI      │
        │ Database Store on  │   │     (gemini-3.5-flash     │
        │ Disk (data/db.json)│   │  NLU, Distress Analysis)  │
        └────────────────────┘   └───────────────────────────┘
```

### Key Sub-Systems
1. **Intelligent Chat Core**: Natural Language Processing evaluated via the server-side `@google/genai` client using the highly performant `gemini-3.5-flash` model.
2. **Distress Detection & Sentiment Engine**: Structured NLU prompts classifying user input intent and computing numeric-weighted safety risk scores (Low, Medium, High, Critical).
3. **Emergency Coordination Center**: Multi-channel workflow delivering automatic satellite GPS alerts to primary contacts on distress validation.
4. **Interactive Area Radar (Map)**: Client-side tracking showing police, medical, and safe shelters sorted dynamically by geographical distance.
5. **Anonymous Safety Reporter**: Encryption-friendly interface allowing citizens to file public-safety warnings anonymously to alert authorities of unlit areas or stalking risks.

---

## 📁 Project Folder Structure

```
├── .env.example              # Template for server-side API Secrets
├── .gitignore                # Production file git exclusions
├── index.html                # Web Application entry markup
├── metadata.json             # Applet branding and frame permissions config
├── package.json              # Full-stack dependencies and scripts
├── server.ts                 # Main Express.js back-end & Vite coordinator
├── tsconfig.json             # TypeScript Compiler config
└── src/
    ├── main.tsx              # Front-end React loader
    ├── index.css             # Tailwind layout & custom Google typography
    ├── types.ts              # Global strongly-typed interface manifests
    └── components/
        ├── MapViewer.tsx     # Location mapping, distance, and safety radar
        └── AdminDashboard.tsx# Operations command telemetry & analytics
```

---

## 📊 Database Collection Schema

The application structures telemetry models consistently across local development (stored persistently in `data/db.json` on write) and standard cloud adapters (MongoDB/Mongoose):

### 1. Users Collection (`User`)
```typescript
interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: "User" | "Admin" | "Emergency Responder";
  createdAt: string;
}
```

### 2. Emergency Contacts Collection (`EmergencyContact`)
```typescript
interface EmergencyContact {
  id: string;
  userId: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  priority: number; // 1 = Critical SOS, 2 = Medium Alert
}
```

### 3. Incidents Collection (`Incident`)
```typescript
interface Incident {
  id: string;
  userId?: string;
  description: string;
  chatSummary?: string;
  detectedIntent: string;
  riskScore: "Low" | "Medium" | "High" | "Critical";
  timestamp: string;
  location: {
    lat: number;
    lng: number;
    address?: string;
  };
  evidence?: { type: string; url: string; name: string }[];
  emergencyContactsNotified: boolean;
  status: "Active" | "Resolved" | "Investigating";
  aiRecommendation?: string;
}
```

---

## 🌐 Complete REST APIs Documentation

### 🔓 Authentication Route
* `POST /api/auth/register` - Registers a new profile.
* `POST /api/auth/login` - Authenticates user. Returns session token.
* `GET /api/auth/me` - Verifies token and returns logged-in identity context.

### 📞 Guardian Emergency Contacts
* `GET /api/contacts` - Lists authorized contacts.
* `POST /api/contacts` - Registers a new safety contact.
* `PUT /api/contacts/:id` - Updates priority levels.
* `DELETE /api/contacts/:id` - Removes guardian.

### 🛡️ Intelligent Chat & AI Workflows
* `POST /api/chat` - Submits a conversational message. Automatically:
  1. Executes Gemini sentiment and risk analysis.
  2. Queries local safety knowledge database (RAG) for legal or physical defense guidelines.
  3. Returns a structured JSON output with appropriate risk severity tags.
  4. Triggers SOS alerts automatically if a Critical risk score is returned.
* `GET /api/chat/history` - Fetches multi-turn memory records.
* `POST /api/chat/history/clear` - Wipes active chat memories.

### 📍 Area Services Radar Map
* `GET /api/nearby` - Takes `lat` and `lng` query params. Calculates coordinates relative to the user position using the Great-Circle distance model and returns sorted police, medical, and crisis shelter endpoints.

### 👁️ Anonymous Hazards Feed
* `POST /api/anonymous-reports` - Citizen reporting form. Captures coordinates, severity weight, and details.
* `GET /api/anonymous-reports` - Retreives all reports (Access restricted to Admins).
* `PUT /api/anonymous-reports/:id` - Updates report status.

---

## ⚙️ Installation & Development Setup

### 1. Prerequisites
Ensure you have Node.js 18+ and npm installed.

### 2. Configure Environment Secrets
Copy `.env.example` to `.env` in the root folder:
```bash
cp .env.example .env
```
Fill in your `GEMINI_API_KEY`:
```env
GEMINI_API_KEY="YOUR_ACTUAL_API_KEY_FROM_AI_STUDIO"
```

### 3. Run Development Server
Boot up the complete full-stack environment. Vite and the Express backend run concurrently on Port `3000`:
```bash
npm run dev
```

### 4. Production Compiling & Bundling
Compile typescript models and package the static bundles into a standalone execution package:
```bash
npm run build
npm start
```
### 5. Accessing on Mobile Devices & Real Phones
To test and run **Varahi** on a real mobile phone or via a mobile web browser over your local Wi-Fi network:

1. **Find your Computer's Local IP Address**:
   - On **Windows** (PowerShell/CMD): Run `ipconfig` and look for the `IPv4 Address` (e.g., `192.168.1.15`).
   - On **macOS/Linux**: Run `ifconfig` or `ip a` and look for your active wireless connection IP.
2. **Connect to the Same Network**:
   - Make sure your mobile device is connected to the **exact same Wi-Fi network** as your host computer.
3. **Open the Mobile Browser**:
   - Open Chrome, Safari, or any mobile browser on your phone and navigate to: `http://<YOUR_COMPUTER_IP>:3000` (e.g., `http://192.168.1.15:3000`).
   
4. **Important Geolocation & Mic Permission Info**:
   - Mobile browsers restrict HTML5 Geolocation and Speech Recognition APIs to secure origins (`HTTPS`).
   - **For local HTTP testing**: You can use the **Quick Test Login Profiles** (available on the login screen) to simulate coordinates and user sessions effortlessly.
   - **For testing real-time GPS & Speech Recognition on your phone**: Create a secure public HTTPS tunnel using tools like `localtunnel` or `ngrok` to get a free secure URL:
     ```bash
     # Using localtunnel
     npx localtunnel --port 3000
     
     # Or using ngrok
     ngrok http 3000
     ```
---

## 🧪 Comprehensive Testing & Validation Guide

### Unit & API Testing (Manual/Postman)
1. **User Auth Verification**: Use `POST /api/auth/register` to create a user and verify the return of `token`.
2. **AI Analysis Check**: Send a safety concern using `POST /api/chat` (e.g., `"someone is following me"`). Validate that the API returns a JSON response specifying `intent: "Stalking"` and `riskScore: "High"`.
3. **SOS Coordinate Calculations**: Make a call to `/api/nearby?lat=12.9716&lng=77.5946` and verify the coordinates and computed `distance` parameter.
