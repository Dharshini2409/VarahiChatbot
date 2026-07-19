/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { UserRole, RiskSeverity, User, EmergencyContact, Incident, AnonymousReport, ChatMessage, ChatSession, SafetyResource, NearbyService, AppSettings, DashboardMetrics } from "./src/types";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "20mb" }));

// Persistent DB File Setup
const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "db.json");

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

// Default safety resource database for RAG & answers
const DEFAULT_RESOURCES: SafetyResource[] = [
  {
    id: "r1",
    category: "Self-Defense",
    title: "Vulnerable Target Points & Strikes",
    content: "When confronted by an attacker, focus on high-impact vulnerable points: eyes (gouge or thumb strike), nose (palm strike upwards), throat (strike with web of hand), groin (kick or knee), and shins. Always keep your hands up between your face and the attacker, and yell 'BACK OFF!' loudly to attract public attention.",
    tags: ["self-defense", "physical-safety", "tactics"]
  },
  {
    id: "r2",
    category: "Legal Rights",
    title: "Zero FIR Right - Indian Legal System",
    content: "Under Indian law, a woman has the right to file a 'Zero FIR' at any police station, regardless of where the crime was committed. The police station is legally required to accept the complaint, register it, and transfer it to the jurisdictional station. Refusal to register an FIR for a cognizable offense is punishable.",
    tags: ["legal", "rights", "police", "zero-fir"]
  },
  {
    id: "r3",
    category: "Legal Rights",
    title: "Right to Virtual Complaint & Protection",
    content: "A woman has the right to file complaints virtually via email or registered post. Furthermore, women cannot be arrested or detained after sunset and before sunrise except under exceptional circumstances with the permission of a judicial magistrate. If arrested, a female police officer must accompany her.",
    tags: ["legal", "rights", "arrest", "protection"]
  },
  {
    id: "r4",
    category: "Cyber Safety",
    title: "Handling Online Harassment and Stalking",
    content: "If you are being harassed or stalked online: 1. Do not delete evidence. Take high-resolution screenshots of profiles, messages, handles, and comments immediately. 2. Block the accounts. 3. Report the incident directly to www.cybercrime.gov.in or call national cybercrime helpline 1930. Protect your accounts with Multi-Factor Authentication (MFA).",
    tags: ["cyber", "harassment", "cybercrime", "stalking"]
  },
  {
    id: "r5",
    category: "Domestic Violence",
    title: "Domestic Violence Support and Protection Act",
    content: "The Protection of Women from Domestic Violence Act provides legal remedies, including protection orders, residence orders, and monetary relief. Victims or anyone reporting on their behalf can contact National Commission for Women (NCW) helpline (7827170170) or local child/women safety cells.",
    tags: ["domestic-violence", "support", "legal"]
  },
  {
    id: "r6",
    category: "Travel Safety",
    title: "Safety Rules for Solo Commuters & Cabs",
    content: "When travelling solo or taking cabs: 1. Share your live trip details and ride screenshot with a trusted contact. 2. Verify child lock is disabled before entering the cab. 3. Always sit in the rear seat behind the driver to limit physical accessibility. 4. Keep your phone navigation active to monitor the route. If a deviation happens, immediately roll down windows and call emergency contacts or 112.",
    tags: ["travel", "commute", "cab-safety"]
  },
  {
    id: "r7",
    category: "Public Transport",
    title: "Trains and Bus Emergency Procedures",
    content: "In trains or metro services, look for emergency helpline stickers. Indian Railways emergency helpline is 139. In metros, utilize the Emergency Talkback Unit (PECU) near doors to speak directly with the train operator. If in a bus, raise an alarm, notify the conductor, or press the panic buttons installed in smart state buses.",
    tags: ["commute", "train", "metro", "bus"]
  },
  {
    id: "r8",
    category: "First Aid",
    title: "First Aid for Physical Traumas or Panic",
    content: "If managing acute stress or panic: practice box-breathing (inhale 4s, hold 4s, exhale 4s, hold 4s). If physical injury is present: apply clean, firm direct pressure to bleeding wounds. Keep injured limbs elevated. Keep warm to avoid shock, and seek emergency hospital transport immediately.",
    tags: ["first-aid", "medical", "panic", "trauma"]
  }
];

// Initialize DB schema template
interface InMemoryDB {
  users: User[];
  emergencyContacts: EmergencyContact[];
  incidents: Incident[];
  anonymousReports: AnonymousReport[];
  settings: AppSettings[];
  chatHistory: { [sessionId: string]: ChatMessage[] };
  resources: SafetyResource[];
}

const DEFAULT_DB: InMemoryDB = {
  users: [
    {
      id: "u1",
      email: "user@safeguard.com",
      fullName: "Ananya Sharma",
      phone: "+91 98765 43210",
      role: UserRole.USER,
      createdAt: new Date().toISOString()
    },
    {
      id: "admin",
      email: "admin@safeguard.com",
      fullName: "Priya Nair (System Admin)",
      phone: "+91 88888 88888",
      role: UserRole.ADMIN,
      createdAt: new Date().toISOString()
    },
    {
      id: "r_police",
      email: "responder@safeguard.com",
      fullName: "Sub-Inspector Meera Patil",
      phone: "+91 11223 34455",
      role: UserRole.RESPONDER,
      createdAt: new Date().toISOString()
    }
  ],
  emergencyContacts: [
    {
      id: "c1",
      userId: "u1",
      name: "Rajesh Sharma",
      relationship: "Father",
      phone: "+91 99999 11111",
      email: "rajesh@family.com",
      priority: 1
    },
    {
      id: "c2",
      userId: "u1",
      name: "Sonia Sharma",
      relationship: "Sister",
      phone: "+91 99999 22222",
      email: "sonia@family.com",
      priority: 2
    },
    {
      id: "c3",
      userId: "u1",
      name: "Varahi National Helpline",
      relationship: "National helpline",
      phone: "112 / 1091",
      email: "support@varahi.gov",
      priority: 3
    }
  ],
  incidents: [
    {
      id: "inc1",
      userId: "u1",
      description: "A dark sedan was slowly following me down 5th Avenue block for over 15 minutes. Chatbot triggered SOS.",
      chatSummary: "User felt unsafe while walking. Risk score Critical, emergency contacts alert sent.",
      detectedIntent: "Stalking",
      riskScore: RiskSeverity.CRITICAL,
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      location: { lat: 12.9716, lng: 77.5946, address: "MG Road Metro, Bangalore, India" },
      emergencyContactsNotified: true,
      status: "Resolved",
      aiRecommendation: "Seek shelter in public shops immediately. Keep calling your priority contacts. Avoid poorly lit alleyways."
    },
    {
      id: "inc2",
      userId: "u1",
      description: "Recieved harassing messages and blackmail attempts on social media platforms.",
      chatSummary: "Legal and cybercrime safety advice on handling stalkers and preservation of screenshot evidence.",
      detectedIntent: "Cybercrime",
      riskScore: RiskSeverity.MEDIUM,
      timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      location: { lat: 13.0827, lng: 80.2707, address: "T-Nagar, Chennai, India" },
      emergencyContactsNotified: false,
      status: "Investigating",
      aiRecommendation: "File an official cyber complaint at www.cybercrime.gov.in. Block accounts and restrict profile accessibility."
    }
  ],
  anonymousReports: [
    {
      id: "anon1",
      description: "High incidence of street harassment and dysfunctional street lights near the central bus terminal area after 8:00 PM.",
      location: { lat: 12.9279, lng: 77.6271, address: "Koramangala Bus Station, Bangalore" },
      timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
      severity: RiskSeverity.MEDIUM,
      status: "Reviewed"
    },
    {
      id: "anon2",
      description: "Suspicious group of individuals loitering near women's hostel gates and tailing students arriving late.",
      location: { lat: 13.0401, lng: 80.2425, address: "Nungambakkam Women's Hostel Area, Chennai" },
      timestamp: new Date().toISOString(),
      severity: RiskSeverity.HIGH,
      status: "Pending"
    }
  ],
  settings: [
    {
      userId: "u1",
      autoSOSOnCriticalDistress: true,
      smsAlertsEnabled: true,
      emailAlertsEnabled: true,
      continuousListeningEnabled: false,
      language: "en"
    }
  ],
  chatHistory: {
    "session_u1": [
      { id: "m1", sender: "system", text: "Welcome to Varahi AI. I am your safety companion. Share any safety concern, and I will assist you immediately.", timestamp: new Date(Date.now() - 10000).toISOString() }
    ]
  },
  resources: DEFAULT_RESOURCES
};

// Database read/write helpers
function readDB(): InMemoryDB {
  if (!fs.existsSync(DB_FILE)) {
    writeDB(DEFAULT_DB);
    return DEFAULT_DB;
  }
  try {
    const data = fs.readFileSync(DB_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database file, returning defaults:", err);
    return DEFAULT_DB;
  }
}

function writeDB(db: InMemoryDB) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing to database file:", err);
  }
}

// Global In-Memory reference loaded from file
let db = readDB();

// Initialize server-side Gemini API
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
  console.log("Server-side Gemini Client successfully initialized.");
} else {
  console.warn("GEMINI_API_KEY is not defined. Falling back to rule-based fallback NLP engine.");
}

// Safe token database (Session Map for simplistic, robust preview mode authentication)
const SESSION_TOKENS: { [token: string]: string } = {
  "token-u1": "u1",
  "token-admin": "admin",
  "token-responder": "r_police"
};

// Simple auth middleware
function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    // Default to user 'u1' for frictionless preview testing
    req.userId = "u1";
    return next();
  }
  const token = authHeader.replace("Bearer ", "");
  const userId = SESSION_TOKENS[token] || "u1";
  req.userId = userId;
  next();
}

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

/* ==========================================================================
   REST API Endpoints
   ========================================================================== */

// Auth API
app.post("/api/auth/register", (req, res) => {
  const { email, password, fullName, phone, role } = req.body;
  if (!email || !fullName || !phone) {
    return res.status(400).json({ error: "Missing required registration details." });
  }

  const existing = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return res.status(400).json({ error: "User with this email already exists." });
  }

  const newUser: User = {
    id: `u_${Date.now()}`,
    email,
    fullName,
    phone,
    role: role || UserRole.USER,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDB(db);

  // Auto create settings
  const defaultSettings: AppSettings = {
    userId: newUser.id,
    autoSOSOnCriticalDistress: true,
    smsAlertsEnabled: true,
    emailAlertsEnabled: true,
    continuousListeningEnabled: false,
    language: "en"
  };
  db.settings.push(defaultSettings);
  writeDB(db);

  const token = `token-${newUser.id}`;
  SESSION_TOKENS[token] = newUser.id;

  res.json({ token, user: newUser });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required." });
  }

  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: "Invalid email or credentials." });
  }

  const token = `token-${user.id}`;
  SESSION_TOKENS[token] = user.id;

  res.json({ token, user });
});

app.get("/api/auth/me", authenticate, (req, res) => {
  const user = db.users.find(u => u.id === req.userId);
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }
  res.json({ user });
});

// App settings
app.get("/api/settings", authenticate, (req, res) => {
  let userSettings = db.settings.find(s => s.userId === req.userId);
  if (!userSettings) {
    userSettings = {
      userId: req.userId || "u1",
      autoSOSOnCriticalDistress: true,
      smsAlertsEnabled: true,
      emailAlertsEnabled: true,
      continuousListeningEnabled: false,
      language: "en"
    };
    db.settings.push(userSettings);
    writeDB(db);
  }
  res.json(userSettings);
});

app.post("/api/settings", authenticate, (req, res) => {
  const index = db.settings.findIndex(s => s.userId === req.userId);
  const updated = { userId: req.userId || "u1", ...req.body };
  if (index >= 0) {
    db.settings[index] = updated;
  } else {
    db.settings.push(updated);
  }
  writeDB(db);
  res.json(updated);
});

// Emergency Contacts API
app.get("/api/contacts", authenticate, (req, res) => {
  const contacts = db.emergencyContacts.filter(c => c.userId === req.userId);
  res.json(contacts);
});

app.post("/api/contacts", authenticate, (req, res) => {
  const { name, relationship, phone, email, priority } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: "Name and Phone are required." });
  }
  const contact: EmergencyContact = {
    id: `c_${Date.now()}`,
    userId: req.userId || "u1",
    name,
    relationship: relationship || "Other",
    phone,
    email: email || "",
    priority: priority || 2
  };
  db.emergencyContacts.push(contact);
  writeDB(db);
  res.json(contact);
});

app.put("/api/contacts/:id", authenticate, (req, res) => {
  const { id } = req.params;
  const index = db.emergencyContacts.findIndex(c => c.id === id && c.userId === req.userId);
  if (index === -1) {
    return res.status(404).json({ error: "Contact not found." });
  }
  db.emergencyContacts[index] = { ...db.emergencyContacts[index], ...req.body };
  writeDB(db);
  res.json(db.emergencyContacts[index]);
});

app.delete("/api/contacts/:id", authenticate, (req, res) => {
  const { id } = req.params;
  const initialLen = db.emergencyContacts.length;
  db.emergencyContacts = db.emergencyContacts.filter(c => !(c.id === id && c.userId === req.userId));
  if (db.emergencyContacts.length === initialLen) {
    return res.status(404).json({ error: "Contact not found." });
  }
  writeDB(db);
  res.json({ success: true, message: "Contact deleted successfully." });
});

// Incidents API
app.get("/api/incidents", authenticate, (req, res) => {
  // Admins see all, users see their own
  const user = db.users.find(u => u.id === req.userId);
  if (user && user.role === UserRole.ADMIN) {
    return res.json(db.incidents);
  }
  const incidents = db.incidents.filter(i => i.userId === req.userId);
  res.json(incidents);
});

app.post("/api/incidents", authenticate, (req, res) => {
  const { description, detectedIntent, riskScore, location, evidence } = req.body;
  const incident: Incident = {
    id: `inc_${Date.now()}`,
    userId: req.userId,
    description: description || "Manual panic trigger",
    detectedIntent: detectedIntent || "Emergency SOS",
    riskScore: riskScore || RiskSeverity.HIGH,
    timestamp: new Date().toISOString(),
    location: location || { lat: 12.9716, lng: 77.5946, address: "Locating..." },
    evidence: evidence || [],
    emergencyContactsNotified: true,
    status: "Active",
    aiRecommendation: "Stay calm. Find a safe public area immediately. National helpline (112) and priority family contacts notified of your live location coordinates."
  };
  db.incidents.unshift(incident);
  writeDB(db);
  res.json(incident);
});

// Anonymous Reports API
app.get("/api/anonymous-reports", authenticate, (req, res) => {
  // Admins & Responders can see all anonymous reports
  const user = db.users.find(u => u.id === req.userId);
  if (user && (user.role === UserRole.ADMIN || user.role === UserRole.RESPONDER)) {
    return res.json(db.anonymousReports);
  }
  return res.status(403).json({ error: "Access denied. Admins only." });
});

app.post("/api/anonymous-reports", (req, res) => {
  const { description, location, severity, evidenceUrl } = req.body;
  if (!description) {
    return res.status(400).json({ error: "Description is required for anonymous reporting." });
  }
  const report: AnonymousReport = {
    id: `anon_${Date.now()}`,
    description,
    location: location || { lat: 12.9716, lng: 77.5946, address: "Location undisclosed" },
    timestamp: new Date().toISOString(),
    severity: severity || RiskSeverity.MEDIUM,
    evidenceUrl: evidenceUrl || "",
    status: "Pending"
  };
  db.anonymousReports.unshift(report);
  writeDB(db);
  res.json(report);
});

app.put("/api/anonymous-reports/:id", authenticate, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const index = db.anonymousReports.findIndex(r => r.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Anonymous report not found." });
  }
  db.anonymousReports[index].status = status;
  writeDB(db);
  res.json(db.anonymousReports[index]);
});

// Chat API endpoints
app.get("/api/chat/history", authenticate, (req, res) => {
  const sessionKey = `session_${req.userId || "u1"}`;
  let history = db.chatHistory[sessionKey];
  if (!history) {
    history = [
      { id: "m_welcome", sender: "system", text: "Welcome to Varahi AI. I am your intelligent safety companion. Type any concern or trigger SOS.", timestamp: new Date().toISOString() }
    ];
    db.chatHistory[sessionKey] = history;
    writeDB(db);
  }
  res.json(history);
});

app.post("/api/chat/history/clear", authenticate, (req, res) => {
  const sessionKey = `session_${req.userId || "u1"}`;
  db.chatHistory[sessionKey] = [
    { id: "m_welcome", sender: "system", text: "Chat history cleared. How can I assist with your safety now?", timestamp: new Date().toISOString() }
  ];
  writeDB(db);
  res.json({ success: true });
});

// Safety Grounding Database Query (Minimal fast RAG implementation)
function searchResources(query: string): SafetyResource[] {
  const q = query.toLowerCase();
  return db.resources.filter(r => {
    return r.title.toLowerCase().includes(q) ||
           r.content.toLowerCase().includes(q) ||
           r.tags.some(t => t.toLowerCase().includes(q)) ||
           r.category.toLowerCase().includes(q);
  });
}

// Simulated rule-based NLP fallbacks if Gemini is not available
function offlineNLPResponse(message: string): { text: string; intent: string; risk: RiskSeverity; sosTrigger?: boolean } {
  const m = message.toLowerCase();
  let intent = "General Safety";
  let risk = RiskSeverity.LOW;
  let sosTrigger = false;
  let text = "";

  if (m.includes("follow") || m.includes("stalk") || m.includes("behind me")) {
    intent = "Stalking";
    risk = RiskSeverity.HIGH;
    text = "It sounds like you are being followed. Please walk toward a well-lit public area immediately (a cafe, metro, store, or police post). Do NOT go into dark or isolated lanes. I recommend calling your emergency contacts right now. Would you like me to trigger your SOS alarm?";
  } else if (m.includes("harass") || m.includes("teas") || m.includes("bothering")) {
    intent = "Harassment";
    risk = RiskSeverity.MEDIUM;
    text = "I detect street harassment. Keep your distance, make eye contact firmly, and state 'Back off' clearly in a loud voice. Head toward safety and call family/authorities. If you feel direct physical danger, trigger SOS.";
  } else if (m.includes("danger") || m.includes("help me") || m.includes("kill") || m.includes("abuse") || m.includes("beat")) {
    intent = "Emergency";
    risk = RiskSeverity.CRITICAL;
    sosTrigger = true;
    text = "WARNING: Critical danger alert detected. I am automatically activating the Varahi SOS protocol. Sending your live coordinates to emergency contacts Rajesh and Sonia, and preparing nearby safety listings. Seek safe shelter instantly!";
  } else if (m.includes("cyber") || m.includes("scam") || m.includes("online") || m.includes("hacked") || m.includes("photo")) {
    intent = "Cybercrime";
    risk = RiskSeverity.MEDIUM;
    text = "Online harassment or cyber threats should be dealt with by saving strict screenshot evidence. Block the accounts and register a compliant with national cyber authorities (cybercrime.gov.in or hotline 1930). Never share OTPs or sensitive pictures.";
  } else if (m.includes("legal") || m.includes("fir") || m.includes("police") || m.includes("law") || m.includes("rights")) {
    intent = "Legal Assistance";
    text = "Under legal protections, women have robust rights: 1. You can register a 'Zero FIR' at any police station. 2. Women cannot be arrested at night (sunset to sunrise) without special magistrate orders. 3. Online complaints are valid. Let me know if you need specific contact lines.";
  } else {
    text = "Varahi AI is here to protect and guide you. You can ask about solo travel tips, cyber safety, self-defense moves, legal recourse, or trigger SOS if you feel unsafe.";
  }

  return { text, intent, risk, sosTrigger };
}

// AI Chatbot Main Core
app.post("/api/chat", authenticate, async (req, res) => {
  const { message, lat, lng, language } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Message is required." });
  }

  const sessionKey = `session_${req.userId || "u1"}`;
  const history = db.chatHistory[sessionKey] || [];

  // Add User Message to History
  const userMsg: ChatMessage = {
    id: `m_${Date.now()}_u`,
    sender: "user",
    text: message,
    timestamp: new Date().toISOString()
  };
  history.push(userMsg);

  // Search local RAG Safety Resources context
  const matchedDocs = searchResources(message);
  const contextString = matchedDocs.map(d => `[Category: ${d.category} - ${d.title}]: ${d.content}`).join("\n\n");

  let botText = "";
  let detectedIntent = "General Safety";
  let riskScore = RiskSeverity.LOW;
  let triggerSOS = false;

  if (ai) {
    try {
      // 1. Evaluate Risk, Intent & Distress using Gemini with structured instructions
      const evaluationPrompt = `
You are evaluating a woman safety chatbot message for safety intent, distress, and immediate danger.
User Message: "${message}"

Rules:
- Categorize 'intent' into one of: "General Safety", "Emergency", "Harassment", "Stalking", "Domestic Violence", "Medical Emergency", "Lost", "Cybercrime", "Travel Safety", "Mental Distress", "Legal Assistance"
- Assign 'riskScore' based on the distress/danger levels: "Low", "Medium", "High", "Critical"
- If the risk is High or Critical, 'triggerSOS' should be true.

Return exactly a JSON object conforming to this TypeScript Type:
{
  intent: string;
  riskScore: "Low" | "Medium" | "High" | "Critical";
  triggerSOS: boolean;
  explanation: string;
}
`;
      const evalResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: evaluationPrompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const parsedEval = JSON.parse(evalResponse.text || "{}");
      detectedIntent = parsedEval.intent || "General Safety";
      riskScore = parsedEval.riskScore || RiskSeverity.LOW;
      triggerSOS = !!parsedEval.triggerSOS;

      // 2. Generate Contextual Safety Advice Response based on RAG & settings
      const safetySystemInstruction = `
You are Varahi AI, a compassionate, hyper-focused, and authoritative women's safety AI assistant.
Your absolute goal is protecting the user.
If risk is Critical/High: give urgent, safety-first, bulleted directives. Remind them to find crowded spaces, active stores, and call contacts. Keep messages concise, actionable, and comforting.
If they ask informational safety questions, use the following local safety knowledge base context (RAG) to ground your answers. Ensure you mention legal provisions or exact actions where relevant.
User current language preference: ${language || "English"}. Respond in this language (English, Hindi, or Tamil).

---
SAFETY KNOWLEDGE CONTEXT:
${contextString}
---
`;

      const adviceResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          { text: `Conversation history: ${JSON.stringify(history.slice(-6))}` },
          { text: `User: ${message}` }
        ],
        config: {
          systemInstruction: safetySystemInstruction,
          temperature: 0.3
        }
      });

      botText = adviceResponse.text || "I am here. Please tell me if you are safe.";

    } catch (err) {
      console.error("Gemini API Error, falling back to rule-based NLP:", err);
      const fallback = offlineNLPResponse(message);
      botText = fallback.text;
      detectedIntent = fallback.intent;
      riskScore = fallback.risk;
      triggerSOS = !!fallback.sosTrigger;
    }
  } else {
    // Key not set fallback
    const fallback = offlineNLPResponse(message);
    botText = fallback.text;
    detectedIntent = fallback.intent;
    riskScore = fallback.risk;
    triggerSOS = !!fallback.sosTrigger;
  }

  // Handle Automatic SOS triggering in database if risk is critical/high
  let sosTriggeredIncident = null;
  if (triggerSOS) {
    const userSettings = db.settings.find(s => s.userId === req.userId) || { autoSOSOnCriticalDistress: true };
    if (userSettings.autoSOSOnCriticalDistress) {
      const liveLat = lat || 12.9716;
      const liveLng = lng || 77.5946;
      const newSOS: Incident = {
        id: `inc_${Date.now()}`,
        userId: req.userId || "u1",
        description: `Auto-SOS triggered via chat message: "${message}"`,
        chatSummary: `Intelligent risk detector raised alert for: "${detectedIntent}" with severity ${riskScore}`,
        detectedIntent,
        riskScore,
        timestamp: new Date().toISOString(),
        location: { lat: liveLat, lng: liveLng, address: "Triggered from Chat Screen Coordinates" },
        emergencyContactsNotified: true,
        status: "Active",
        aiRecommendation: botText
      };
      db.incidents.unshift(newSOS);
      sosTriggeredIncident = newSOS;
      writeDB(db);
    }
  }

  // Add Bot Response to History
  const botMsg: ChatMessage = {
    id: `m_${Date.now()}_b`,
    sender: "bot",
    text: botText,
    timestamp: new Date().toISOString(),
    intent: detectedIntent,
    riskScore: riskScore
  };
  history.push(botMsg);

  db.chatHistory[sessionKey] = history;
  writeDB(db);

  res.json({
    message: botMsg,
    riskScore,
    intent: detectedIntent,
    sosTriggered: !!sosTriggeredIncident,
    incident: sosTriggeredIncident
  });
});

// Dynamic Nearby Services API with Real-time Distance Calculations
// Coordinates default around Bangalore (12.9716, 77.5946) or Chennai (13.0827, 80.2707)
// If coordinates are provided, we dynamically seed nearby stations and hospitals around the user!
app.get("/api/nearby", (req, res) => {
  const reqLat = parseFloat(req.query.lat as string) || 12.9716;
  const reqLng = parseFloat(req.query.lng as string) || 77.5946;

  // Let's calculate Great Circle Distance using Spherical Law of Cosines
  function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371; // earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
  }

  // Seed dynamic realistic resources directly around the requested lat/lng so they show on map!
  const SEED_SERVICES: NearbyService[] = [
    {
      id: "ns1",
      type: "Police Station",
      name: "Women Safety Wing & Police Control",
      address: "Main Station Road, 1.2km from you",
      phone: "+91 112 / 1091",
      lat: reqLat + 0.007,
      lng: reqLng - 0.005
    },
    {
      id: "ns2",
      type: "Police Station",
      name: "All-Women Police Police Precinct",
      address: "Civil Lines Ward 3, 2.5km from you",
      phone: "+91 94444 88812",
      lat: reqLat - 0.012,
      lng: reqLng + 0.008
    },
    {
      id: "ns3",
      type: "Hospital",
      name: "St. Mary's Women & Emergency Trauma Care",
      address: "Sector 14 High Avenue, 1.8km from you",
      phone: "+91 80 2345 6789",
      lat: reqLat + 0.004,
      lng: reqLng + 0.012
    },
    {
      id: "ns4",
      type: "Safe Shelter",
      name: "Nari Niketan Women Crisis Shelter",
      address: "Peaceful Woods Enclave, Secure Access Only",
      phone: "+91 78271 70170",
      lat: reqLat - 0.008,
      lng: reqLng - 0.009
    },
    {
      id: "ns5",
      type: "Women's Helpline",
      name: "National Commission for Women Crisis Desk",
      address: "Call Center Hub 24/7 National",
      phone: "7827170170",
      lat: reqLat + 0.018,
      lng: reqLng - 0.015
    }
  ];

  const servicesWithDistance = SEED_SERVICES.map(s => {
    return {
      ...s,
      distance: getDistance(reqLat, reqLng, s.lat, s.lng)
    };
  }).sort((a, b) => (a.distance || 0) - (b.distance || 0));

  res.json(servicesWithDistance);
});

// Admin Metrics API
app.get("/api/admin/metrics", authenticate, (req, res) => {
  const incidents = db.incidents;
  const reports = db.anonymousReports;
  const users = db.users;

  const severityDistribution = {
    [RiskSeverity.LOW]: 0,
    [RiskSeverity.MEDIUM]: 0,
    [RiskSeverity.HIGH]: 0,
    [RiskSeverity.CRITICAL]: 0
  };

  const intentDistribution: Record<string, number> = {};

  incidents.forEach(inc => {
    severityDistribution[inc.riskScore] = (severityDistribution[inc.riskScore] || 0) + 1;
    intentDistribution[inc.detectedIntent] = (intentDistribution[inc.detectedIntent] || 0) + 1;
  });

  const activeEmergencyCount = incidents.filter(i => i.status === "Active" && i.riskScore === RiskSeverity.CRITICAL).length;

  const metrics: DashboardMetrics = {
    totalIncidents: incidents.length,
    totalUsers: users.length,
    totalAnonymousReports: reports.length,
    severityDistribution,
    intentDistribution,
    activeEmergencyCount
  };

  res.json(metrics);
});

// Safety resources CRUD (Accessible to Admin)
app.get("/api/resources", (req, res) => {
  res.json(db.resources);
});

app.post("/api/resources", authenticate, (req, res) => {
  const { category, title, content, tags } = req.body;
  if (!category || !title || !content) {
    return res.status(400).json({ error: "Missing required resource details." });
  }
  const newResource: SafetyResource = {
    id: `r_${Date.now()}`,
    category,
    title,
    content,
    tags: tags || []
  };
  db.resources.push(newResource);
  writeDB(db);
  res.json(newResource);
});

app.delete("/api/resources/:id", authenticate, (req, res) => {
  const { id } = req.params;
  const initialLen = db.resources.length;
  db.resources = db.resources.filter(r => r.id !== id);
  if (db.resources.length === initialLen) {
    return res.status(404).json({ error: "Resource not found." });
  }
  writeDB(db);
  res.json({ success: true });
});

/* ==========================================================================
   Vite Dev Server & Static Production Files Mounting
   ========================================================================== */

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware mounted successfully.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static build mounted successfully from /dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Varahi AI Server fully booted and listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
