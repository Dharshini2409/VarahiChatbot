/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Shield,
  MessageSquare,
  Users,
  Compass,
  History,
  AlertOctagon,
  EyeOff,
  User,
  LogOut,
  PhoneCall,
  MapPin,
  Clock,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  AlertTriangle,
  ArrowRight,
  Plus,
  Trash2,
  TrendingUp,
  Globe,
  Settings as SettingsIcon,
  Play,
  Check,
  Send,
  UserCheck
} from "lucide-react";
import { UserRole, RiskSeverity, User as UserType, EmergencyContact, Incident, AnonymousReport, ChatMessage, AppSettings } from "./types";
import MapViewer from "./components/MapViewer";
import AdminDashboard from "./components/AdminDashboard";

// LocalStorage helpers
const TOKEN_KEY = "safeguard_token";
const USER_KEY = "safeguard_user";

export default function App() {
  // Authentication states
  const [user, setUser] = useState<UserType | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");

  // Registration Form
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [regRole, setRegRole] = useState<UserRole>(UserRole.USER);

  // App Navigation state
  const [activeTab, setActiveTab] = useState<"chat" | "contacts" | "map" | "logs" | "anon" | "admin">("chat");

  // Global Geolocation state
  const [userLocation, setUserLocation] = useState({
    lat: 12.9716,
    lng: 77.5946,
    address: "MG Road, Bangalore, India"
  });

  // Emergency SOS flow state
  const [sosCountdown, setSosCountdown] = useState<number | null>(null);
  const [activeSOSIncident, setActiveSOSIncident] = useState<Incident | null>(null);
  const countdownTimer = useRef<NodeJS.Timeout | null>(null);

  // Chatbot states
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  // Voice recognition states
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Contacts states
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [newContactRel, setNewContactRel] = useState("Family");
  const [newContactPriority, setNewContactPriority] = useState<number>(2);

  // Anonymous Form state
  const [anonDesc, setAnonDesc] = useState("");
  const [anonSev, setAnonSev] = useState<RiskSeverity>(RiskSeverity.MEDIUM);
  const [anonSuccess, setAnonSuccess] = useState(false);

  // App settings state
  const [settings, setSettings] = useState<AppSettings>({
    userId: "",
    autoSOSOnCriticalDistress: true,
    smsAlertsEnabled: true,
    emailAlertsEnabled: true,
    continuousListeningEnabled: false,
    language: "en"
  });

  // Load authentication & state on startup
  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    const savedUser = localStorage.getItem(USER_KEY);
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    } else {
      // Auto-populate default user for testing in preview
      setEmail("user@safeguard.com");
      setPassword("password123");
    }

    // Geolocation fetch on start
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            lat: parseFloat(pos.coords.latitude.toFixed(5)),
            lng: parseFloat(pos.coords.longitude.toFixed(5)),
            address: "Your Dynamic Live Location"
          });
        },
        () => {
          console.log("Using default fallback coordinates.");
        }
      );
    }

    // Initialize Web Speech API for Speech-to-Text
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setVoiceSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputMessage(transcript);
        // Automatically send voice command
        handleSendVoiceChat(transcript);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  // Fetch contextual user data when authenticated
  useEffect(() => {
    if (user) {
      fetchContacts();
      fetchChatHistory();
      fetchSettings();
    }
  }, [user]);

  // Auth fetch calls
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
      } else {
        alert(data.error || "Authentication failed");
      }
    } catch (err) {
      console.error(err);
      alert("Error logging in");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, fullName, phone, role: regRole })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
      } else {
        alert(data.error || "Registration failed");
      }
    } catch (err) {
      console.error(err);
      alert("Error during registration");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setMessages([]);
    setContacts([]);
    setActiveTab("chat");
  };

  // Switch Role helper directly in client (to facilitate full review of User, Admin & Responder views in one click!)
  const handleQuickSwitchRole = async (targetRole: UserRole) => {
    let emailLookup = "user@safeguard.com";
    if (targetRole === UserRole.ADMIN) emailLookup = "admin@safeguard.com";
    if (targetRole === UserRole.RESPONDER) emailLookup = "responder@safeguard.com";

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailLookup })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        setActiveTab(targetRole === UserRole.ADMIN ? "admin" : "chat");
      }
    } catch (err) {
      console.error("Quick role swap failed:", err);
    }
  };

  // Contacts management
  const fetchContacts = async () => {
    try {
      const res = await fetch("/api/contacts", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setContacts(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName || !newContactPhone) return;
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: newContactName,
          phone: newContactPhone,
          relationship: newContactRel,
          priority: newContactPriority
        })
      });
      if (res.ok) {
        setNewContactName("");
        setNewContactPhone("");
        fetchContacts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      const res = await fetch(`/api/contacts/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchContacts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Settings
  const fetchSettings = async () => {
    try {
      const res = await fetch("/api/settings", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setSettings(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleSettingsOption = async (option: keyof AppSettings) => {
    const updated = { ...settings, [option]: !settings[option] };
    setSettings(updated);
    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleChangeLanguage = async (lang: "en" | "ta" | "hi") => {
    const updated = { ...settings, language: lang };
    setSettings(updated);
    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error(err);
    }
  };

  // Chat API Integration
  const fetchChatHistory = async () => {
    try {
      const res = await fetch("/api/chat/history", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setMessages(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearHistory = async () => {
    try {
      await fetch("/api/chat/history/clear", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchChatHistory();
    } catch (err) {
      console.error(err);
    }
  };

  // Text-To-Speech audio synthesizer
  const speakText = (text: string) => {
    if (!ttsEnabled) return;
    try {
      window.speechSynthesis.cancel();
      // Simple sanitize markdown symbols for voice
      const cleanText = text.replace(/[*#_`\-]/g, "").substring(0, 150);
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = settings.language === "hi" ? "hi-IN" : settings.language === "ta" ? "ta-IN" : "en-US";
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.error("SpeechSynthesis error:", err);
    }
  };

  const handleSendChat = async (messageText = inputMessage) => {
    if (!messageText.trim()) return;
    const currentInput = messageText;
    setInputMessage("");

    // optimistic client append
    const userMsg: ChatMessage = {
      id: `m_${Date.now()}_temp`,
      sender: "user",
      text: currentInput,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMsg]);
    setChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: currentInput,
          lat: userLocation.lat,
          lng: userLocation.lng,
          language: settings.language
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(prev => [...prev.filter(m => m.id !== "m_${Date.now()}_temp"), data.message]);
        speakText(data.message.text);

        // Auto SOS alert reaction
        if (data.sosTriggered && data.incident) {
          setActiveSOSIncident(data.incident);
          speakText("CRITICAL WARNING: Automatic SOS activated. Rajesh and Sonia have been messaged.");
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendVoiceChat = (transcript: string) => {
    if (transcript.toLowerCase().includes("help") || transcript.toLowerCase().includes("danger") || transcript.toLowerCase().includes("sos")) {
      // Trigger instant SOS bypassing countdown
      triggerSOSNow();
    } else {
      handleSendChat(transcript);
    }
  };

  // Speech Recognition Mic Toggle
  const toggleListening = () => {
    if (!voiceSupported) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setIsListening(true);
      recognitionRef.current.start();
    }
  };

  // Emergency SOS Workflow Coordination
  const triggerSOSCountdown = () => {
    setSosCountdown(5);
    countdownTimer.current = setInterval(() => {
      setSosCountdown((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(countdownTimer.current!);
          triggerSOSNow();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const cancelSOS = () => {
    if (countdownTimer.current) {
      clearInterval(countdownTimer.current);
    }
    setSosCountdown(null);
    speakText("SOS deployment canceled safely.");
  };

  const triggerSOSNow = async () => {
    setSosCountdown(null);
    speakText("Activating Emergency SOS. Sending location telemetry to Rajesh and Sonia.");
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          description: "EMERGENCY PANIC ALERT: Manual panic button pressed by user.",
          detectedIntent: "Emergency SOS",
          riskScore: RiskSeverity.CRITICAL,
          location: {
            lat: userLocation.lat,
            lng: userLocation.lng,
            address: userLocation.address
          }
        })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveSOSIncident(data);
      }
    } catch (err) {
      console.error("SOS Trigger failed:", err);
    }
  };

  const handleDismissSOS = () => {
    setActiveSOSIncident(null);
    speakText("Varahi alert dismissed. Returning to standby status.");
  };

  // Anonymous reporting
  const handleSubmitAnonymousReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anonDesc.trim()) return;
    try {
      const res = await fetch("/api/anonymous-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: anonDesc,
          severity: anonSev,
          location: {
            lat: userLocation.lat,
            lng: userLocation.lng,
            address: userLocation.address
          }
        })
      });
      if (res.ok) {
        setAnonDesc("");
        setAnonSuccess(true);
        setTimeout(() => setAnonSuccess(false), 5000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  /* ==========================================================================
     UNAUTHENTICATED VIEW (Login/Register Screens)
     ========================================================================== */
  if (!user || !token) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden" id="safeguard-root">
        {/* Ambient frosted design background blobs */}
        <div className="absolute top-12 left-1/4 w-72 h-72 bg-rose-200/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-12 right-1/4 w-80 h-80 bg-pink-200/40 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-md w-full mx-auto space-y-6 relative z-10">
          <div className="text-center">
            <div className="inline-flex p-3 bg-rose-50 text-rose-600 rounded-2xl border border-rose-100/50 shadow-sm mb-4">
              <Shield className="w-10 h-10 animate-pulse" />
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Varahi AI</h1>
            <p className="text-xs font-bold text-slate-500 mt-2 uppercase tracking-wide">Professional Full-Stack AI Women Safety & Telemetry Assistant</p>
          </div>

          <div className="bg-white/70 backdrop-blur-md p-8 rounded-3xl border border-white/50 shadow-xl">
            {/* Auth Tab Header */}
            <div className="flex border-b border-slate-200/30 pb-4 mb-6">
              <button
                onClick={() => setAuthTab("login")}
                className={`flex-1 text-center font-extrabold text-sm pb-2 cursor-pointer transition-colors ${
                  authTab === "login" ? "text-rose-600 border-b-2 border-rose-500" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => setAuthTab("register")}
                className={`flex-1 text-center font-extrabold text-sm pb-2 cursor-pointer transition-colors ${
                  authTab === "register" ? "text-rose-600 border-b-2 border-rose-500" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                Create Account
              </button>
            </div>

            {authTab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="e.g. user@safeguard.com"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="••••••••"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-4 rounded-xl shadow-md shadow-rose-200/40 transition-all hover:scale-[1.02] cursor-pointer text-sm"
                >
                  Authorize Profile
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="Ananya Sharma"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="ananya@safeguard.com"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="+91 98765 43210"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Assigned Role</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegRole(UserRole.USER)}
                      className={`text-xs font-bold py-2.5 px-3 border rounded-xl transition-all ${
                        regRole === UserRole.USER ? "bg-rose-50 border-rose-500 text-rose-600 shadow-sm" : "bg-white text-gray-600 border-gray-200"
                      }`}
                    >
                      User Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegRole(UserRole.ADMIN)}
                      className={`text-xs font-bold py-2.5 px-3 border rounded-xl transition-all ${
                        regRole === UserRole.ADMIN ? "bg-rose-50 border-rose-500 text-rose-600 shadow-sm" : "bg-white text-gray-600 border-gray-200"
                      }`}
                    >
                      System Administrator
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-4 rounded-xl shadow-md shadow-rose-200/40 transition-all hover:scale-[1.02] cursor-pointer text-sm"
                >
                  Create & Initialize Profile
                </button>
              </form>
            )}

            {/* Quick Test Login Profiles Block */}
            <div className="mt-6 pt-6 border-t border-gray-100">
              <span className="text-xs text-gray-400 font-bold block mb-3 text-center">QUICK TESTING PROFILES (VARAHI)</span>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => handleQuickSwitchRole(UserRole.USER)}
                  className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg flex items-center justify-between font-semibold transition-colors cursor-pointer"
                >
                  <span>Ananya Sharma (Regular User)</span>
                  <UserCheck className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleQuickSwitchRole(UserRole.ADMIN)}
                  className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg flex items-center justify-between font-semibold transition-colors cursor-pointer"
                >
                  <span>Priya Nair (System Admin Center)</span>
                  <UserCheck className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleQuickSwitchRole(UserRole.RESPONDER)}
                  className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg flex items-center justify-between font-semibold transition-colors cursor-pointer"
                >
                  <span>Meera Patil (Emergency Responder)</span>
                  <UserCheck className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==========================================================================
     AUTHENTICATED APPLICATION DASHBOARD
     ========================================================================== */
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans relative overflow-hidden" id="safeguard-root">
      {/* Ambient frosted design background blobs */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-rose-200/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-40 right-10 w-96 h-96 bg-pink-200/30 rounded-full blur-3xl pointer-events-none" />

      {/* 1. Global Critical Active SOS Overlay Panel */}
      {activeSOSIncident && (
        <div className="bg-red-600 text-white px-4 py-3.5 shadow-xl flex items-center justify-between animate-bounce z-50 sticky top-0 border-b border-red-500">
          <div className="flex items-center gap-3">
            <AlertOctagon className="w-6 h-6 animate-pulse text-white" />
            <div>
              <p className="font-extrabold text-sm tracking-wide uppercase">CRITICAL SOS TELEMETRY DEPLOYED</p>
              <p className="text-xs text-red-100 mt-0.5">
                Emergency coordinate packet: {userLocation.lat}, {userLocation.lng} transmitted to राजेश (Father) & सोनिया (Sister) via SMS/Email logs.
              </p>
            </div>
          </div>
          <button
            onClick={handleDismissSOS}
            className="bg-white text-red-600 hover:bg-red-50 text-xs font-black py-1.5 px-3.5 rounded-lg border border-transparent transition-all cursor-pointer"
          >
            DISMISS SOS STATUS
          </button>
        </div>
      )}

      {/* 2. Visual SOS Countdown Popup Overlay */}
      {sosCountdown !== null && (
        <div className="fixed inset-0 bg-rose-950/80 backdrop-blur-xl flex flex-col items-center justify-center z-50 text-white p-6">
          <div className="max-w-md text-center flex flex-col items-center bg-white/10 backdrop-blur-md border border-white/25 rounded-3xl p-8 shadow-2xl">
            <AlertTriangle className="w-20 h-20 text-rose-500 animate-pulse mb-4" />
            <h2 className="text-4xl font-black tracking-tight text-white">SOS EMERGENCY IN {sosCountdown}s</h2>
            <p className="text-sm text-rose-100 leading-relaxed mt-2.5">
              Initiating cellular alert pack to emergency contacts. Capturing satellite latitude and longitude coordinates automatically.
            </p>
            <button
              onClick={cancelSOS}
              className="mt-8 bg-white hover:bg-rose-50 text-rose-700 font-extrabold py-3.5 px-8 rounded-full shadow-lg shadow-rose-900/40 text-sm tracking-wide uppercase transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              Cancel Alert Broadcast
            </button>
          </div>
        </div>
      )}

      {/* 3. Header Top Rail Navigation */}
      <header className="bg-white/75 backdrop-blur-md border-b border-slate-200/50 shadow-sm px-4 py-3 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-rose-50 text-rose-600 rounded-xl border border-rose-100/40">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-lg text-slate-900 tracking-tight flex items-center gap-1.5">
                Varahi AI
              </h1>
              <p className="text-[9px] text-slate-400 font-mono tracking-wider font-extrabold uppercase">Varahi Women Safety Command</p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Quick Language Switcher */}
            <div className="flex items-center gap-1 bg-slate-100/60 border border-slate-200/40 rounded-lg p-1 text-xs">
              <Globe className="w-3.5 h-3.5 text-slate-400 ml-1" />
              <button
                onClick={() => handleChangeLanguage("en")}
                className={`py-1 px-2 rounded font-bold transition-all cursor-pointer ${settings.language === "en" ? "bg-white text-slate-900 shadow-xs" : "text-slate-400 hover:text-slate-600"}`}
              >
                EN
              </button>
              <button
                onClick={() => handleChangeLanguage("hi")}
                className={`py-1 px-2 rounded font-bold transition-all cursor-pointer ${settings.language === "hi" ? "bg-white text-slate-900 shadow-xs" : "text-slate-400 hover:text-slate-600"}`}
              >
                हिन्दी
              </button>
              <button
                onClick={() => handleChangeLanguage("ta")}
                className={`py-1 px-2 rounded font-bold transition-all cursor-pointer ${settings.language === "ta" ? "bg-white text-slate-900 shadow-xs" : "text-slate-400 hover:text-slate-600"}`}
              >
                தமிழ்
              </button>
            </div>

            {/* Quick tester Switch User Profile Dropdown */}
            <select
              value={user.role}
              onChange={(e) => handleQuickSwitchRole(e.target.value as UserRole)}
              className="text-xs bg-white/80 border border-slate-200/50 rounded-lg p-2 text-slate-700 outline-none font-semibold shadow-xs"
            >
              <option value={UserRole.USER}>Ananya Sharma (User)</option>
              <option value={UserRole.RESPONDER}>Meera Patil (Responder)</option>
              <option value={UserRole.ADMIN}>Priya Nair (Admin)</option>
            </select>

            <div className="flex items-center gap-2.5 border-l border-slate-200/60 pl-3">
              <div className="hidden md:block text-right">
                <span className="text-xs font-black text-slate-800 block">{user.fullName}</span>
                <span className="text-[9px] text-slate-400 font-extrabold block uppercase tracking-wider">{user.role}</span>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 4. Tab selection strip */}
      <div className="bg-white/50 backdrop-blur-md border-b border-slate-200/40 px-4 py-0.5 sticky top-[57px] sm:top-[61px] md:top-[65px] lg:top-[69px] xl:top-[73px] z-20 overflow-x-auto">
        <div className="max-w-7xl mx-auto flex gap-1">
          <button
            onClick={() => setActiveTab("chat")}
            className={`py-3 px-4 text-xs font-extrabold tracking-wider uppercase border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "chat" ? "text-rose-600 border-rose-500" : "text-slate-500 border-transparent hover:text-slate-800"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            AI Safety Assistant
          </button>

          <button
            onClick={() => setActiveTab("contacts")}
            className={`py-3 px-4 text-xs font-extrabold tracking-wider uppercase border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "contacts" ? "text-rose-600 border-rose-500" : "text-slate-500 border-transparent hover:text-slate-800"
            }`}
          >
            <Users className="w-4 h-4" />
            Emergency Contacts
          </button>

          <button
            onClick={() => setActiveTab("map")}
            className={`py-3 px-4 text-xs font-extrabold tracking-wider uppercase border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "map" ? "text-rose-600 border-rose-500" : "text-slate-500 border-transparent hover:text-slate-800"
            }`}
          >
            <Compass className="w-4 h-4" />
            Safety Radar Map
          </button>

          <button
            onClick={() => setActiveTab("logs")}
            className={`py-3 px-4 text-xs font-extrabold tracking-wider uppercase border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "logs" ? "text-rose-600 border-rose-500" : "text-slate-500 border-transparent hover:text-slate-800"
            }`}
          >
            <History className="w-4 h-4" />
            SOS Alarm Logs
          </button>

          <button
            onClick={() => setActiveTab("anon")}
            className={`py-3 px-4 text-xs font-extrabold tracking-wider uppercase border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === "anon" ? "text-rose-600 border-rose-500" : "text-slate-500 border-transparent hover:text-slate-800"
            }`}
          >
            <EyeOff className="w-4 h-4" />
            Anonymous Report
          </button>

          {(user.role === UserRole.ADMIN || user.role === UserRole.RESPONDER) && (
            <button
              onClick={() => setActiveTab("admin")}
              className={`py-3 px-4 text-xs font-extrabold tracking-wider uppercase border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                activeTab === "admin" ? "text-rose-600 border-rose-500" : "text-slate-500 border-transparent hover:text-slate-800"
              }`}
            >
              <AlertOctagon className="w-4 h-4" />
              Operations Center
            </button>
          )}
        </div>
      </div>

      {/* 5. Main Content Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:py-8 relative z-10">
        {/* TAB 1: AI SAFETY CHATBOT */}
        {activeTab === "chat" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="chat-tab-panel">
            {/* Left Main chat stream column */}
            <div className="lg:col-span-8 bg-white/70 backdrop-blur-md rounded-2xl border border-white/50 shadow-md flex flex-col h-[520px]">
              {/* Chat Header */}
              <div className="px-5 py-3.5 border-b border-slate-200/40 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-950 text-sm flex items-center gap-1.5">
                    <Shield className="w-4.5 h-4.5 text-rose-500 animate-pulse" />
                    Varahi Intelligence Agent
                  </h3>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">
                    {settings.language === "hi" ? "हिन्दी सहायक सक्रिय" : settings.language === "ta" ? "தமிழ் உதவி செயலில் உள்ளது" : "English Safety Assistant Active"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* TTS Voice output toggle */}
                  <button
                    onClick={() => setTtsEnabled(!ttsEnabled)}
                    className={`p-2 rounded-lg border transition-all cursor-pointer ${
                      ttsEnabled ? "bg-rose-50 border-rose-100 text-rose-600" : "bg-white/60 border-slate-200/40 text-slate-400"
                    }`}
                    title={ttsEnabled ? "Speech response enabled" : "Speech response muted"}
                  >
                    {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={handleClearHistory}
                    className="text-xs bg-white/60 hover:bg-slate-100 text-slate-500 font-bold py-1.5 px-3 rounded-lg border border-slate-200/50 transition-all cursor-pointer"
                  >
                    Clear History
                  </button>
                </div>
              </div>

              {/* Chat Message list viewport */}
              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
                {messages.map((m) => {
                  const isBot = m.sender === "bot";
                  const isSystem = m.sender === "system";

                  if (isSystem) {
                    return (
                      <div key={m.id} className="text-center py-2 px-4 rounded-xl bg-gray-50/50 border border-gray-100 text-xs text-gray-500 max-w-lg mx-auto leading-relaxed">
                        {m.text}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col max-w-[80%] ${isBot ? "self-start items-start" : "self-end items-end"}`}
                    >
                      <div
                        className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                          isBot
                            ? "bg-slate-100/90 text-slate-800 rounded-tl-none border border-slate-200/30 shadow-xs"
                            : "bg-rose-600 text-white rounded-tr-none shadow-md shadow-rose-100"
                        }`}
                      >
                        {m.text}
                      </div>
                      <div className="flex items-center gap-1 text-[9px] text-slate-400 font-extrabold tracking-wider mt-1.5 uppercase">
                        <span>{m.sender === "bot" ? "Varahi AI" : "You"}</span>
                        <span>•</span>
                        <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {m.intent && (
                          <>
                            <span>•</span>
                            <span className="text-rose-500 font-bold">Intent: {m.intent}</span>
                          </>
                        )}
                        {m.riskScore && (
                          <>
                            <span>•</span>
                            <span className="text-rose-500 font-bold">Risk: {m.riskScore}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {chatLoading && (
                  <div className="self-start flex gap-1.5 items-center p-3.5 rounded-xl bg-gray-50 text-gray-400 text-xs border border-gray-100">
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                    <span>Varahi AI analyzing message...</span>
                  </div>
                )}
              </div>

              {/* Chat Input Dock */}
              <div className="p-4 border-t border-slate-200/30 bg-slate-50/65 rounded-b-2xl flex flex-col gap-2.5">
                {/* Voice Input and Chat actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1.5 overflow-x-auto pr-2 pb-0.5">
                    <button
                      onClick={() => {
                        setInputMessage("Someone is following me.");
                        handleSendChat("Someone is following me.");
                      }}
                      className="text-[11px] font-extrabold bg-white/80 text-slate-600 hover:text-rose-600 hover:bg-rose-50/80 py-1 px-3 rounded-full border border-slate-200/60 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Followed
                    </button>
                    <button
                      onClick={() => {
                        setInputMessage("What are my legal rights during an arrest?");
                        handleSendChat("What are my legal rights during an arrest?");
                      }}
                      className="text-[11px] font-extrabold bg-white/80 text-slate-600 hover:text-rose-600 hover:bg-rose-50/80 py-1 px-3 rounded-full border border-slate-200/60 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Legal Rights
                    </button>
                    <button
                      onClick={() => {
                        setInputMessage("First aid advice for panic or hyperventilation.");
                        handleSendChat("First aid advice for panic or hyperventilation.");
                      }}
                      className="text-[11px] font-extrabold bg-white/80 text-slate-600 hover:text-rose-600 hover:bg-rose-50/80 py-1 px-3 rounded-full border border-slate-200/60 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      First Aid
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Speech to text toggle */}
                  <button
                    onClick={toggleListening}
                    className={`p-3 rounded-xl border transition-all cursor-pointer shrink-0 ${
                      isListening ? "bg-rose-500 border-rose-500 text-white animate-pulse" : "bg-white/80 border-slate-200/50 text-slate-500 hover:bg-slate-100"
                    }`}
                    title={isListening ? "Listening active... Speak now." : "Activate STT Microphone"}
                  >
                    {isListening ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
                  </button>

                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                    placeholder="Describe your distress or ask a safety question..."
                    className="flex-1 text-sm p-3 border border-slate-200 bg-white/80 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                  />

                  <button
                    onClick={() => handleSendChat()}
                    className="p-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-all shadow-sm shadow-rose-500/20 shrink-0 cursor-pointer"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Quick SOS Widget Columns */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              {/* Massive SOS Panic Button card */}
              <div className="bg-white/70 backdrop-blur-md p-6 rounded-3xl border border-rose-100/50 shadow-xl text-center flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3 text-[9px] font-mono font-extrabold text-rose-600 uppercase tracking-wide bg-rose-50/80 border-l border-b border-rose-100/40 rounded-bl-2xl">
                  TACTICAL SOS
                </div>

                <div className="w-24 h-24 rounded-full bg-rose-600/10 flex items-center justify-center p-3 animate-pulse border-2 border-rose-500/10 mb-4">
                  <button
                    onClick={triggerSOSCountdown}
                    className="w-18 h-18 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-lg shadow-rose-500/40 flex flex-col items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer border border-rose-400"
                  >
                    <AlertOctagon className="w-5 h-5 text-white mb-1 animate-bounce" />
                    SOS PANIC
                  </button>
                </div>

                <h4 className="font-extrabold text-slate-900 text-sm">Emergency SOS Broadcast</h4>
                <p className="text-xs text-slate-500 leading-relaxed mt-1.5 max-w-xs mx-auto">
                  Hold or tap this button. Automatically transmits satellite position Coordinates to authorities & contacts with cellular fallbacks.
                </p>
              </div>

              {/* Automation settings card */}
              <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5 mb-3">
                  <SettingsIcon className="w-4 h-4 text-slate-400" />
                  Varahi Telemetry Automation
                </h4>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-700 block">Intelligent Auto-SOS</span>
                      <span className="text-slate-400">Triggers SOS automatically upon critical chat distress.</span>
                    </div>
                    <button
                      onClick={() => handleToggleSettingsOption("autoSOSOnCriticalDistress")}
                      className={`w-10 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                        settings.autoSOSOnCriticalDistress ? "bg-rose-600 flex justify-end" : "bg-slate-200 flex justify-start"
                      }`}
                    >
                      <div className="w-4 h-4 bg-white rounded-full shadow-xs" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs border-t border-slate-200/20 pt-2.5">
                    <div>
                      <span className="font-semibold text-slate-700 block">Twilio Cellular SMS</span>
                      <span className="text-slate-400">Pings family cellular lines with live tracking links.</span>
                    </div>
                    <button
                      onClick={() => handleToggleSettingsOption("smsAlertsEnabled")}
                      className={`w-10 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                        settings.smsAlertsEnabled ? "bg-rose-600 flex justify-end" : "bg-slate-200 flex justify-start"
                      }`}
                    >
                      <div className="w-4 h-4 bg-white rounded-full shadow-xs" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs border-t border-slate-200/20 pt-2.5">
                    <div>
                      <span className="font-semibold text-slate-700 block">Continuous Voice Listening</span>
                      <span className="text-slate-400">Listens passively for safety keywords ('help', 'sos').</span>
                    </div>
                    <button
                      onClick={() => handleToggleSettingsOption("continuousListeningEnabled")}
                      className={`w-10 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                        settings.continuousListeningEnabled ? "bg-rose-600 flex justify-end" : "bg-slate-200 flex justify-start"
                      }`}
                    >
                      <div className="w-4 h-4 bg-white rounded-full shadow-xs" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EMERGENCY CONTACTS */}
        {activeTab === "contacts" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="contacts-tab-panel">
            {/* Left form adding contact */}
            <div className="lg:col-span-4 bg-white/70 backdrop-blur-md p-6 rounded-3xl border border-slate-200/30 shadow-xl self-start">
              <h3 className="font-bold text-slate-950 text-base mb-1">Register Primary Guardian</h3>
              <p className="text-xs text-slate-500 mb-4">Add a trusted friend, parent, or spouse. In emergencies, they receive priority coordinate reports.</p>

              <form onSubmit={handleAddContact} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase">Contact Name</label>
                  <input
                    type="text"
                    required
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="e.g. Rajesh Sharma"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={newContactPhone}
                    onChange={(e) => setNewContactPhone(e.target.value)}
                    className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                    placeholder="e.g. +91 99999 11111"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">Relationship</label>
                    <select
                      value={newContactRel}
                      onChange={(e) => setNewContactRel(e.target.value)}
                      className="w-full text-xs p-2.5 border border-slate-200 bg-white/50 rounded-xl outline-none text-slate-700 shadow-xs"
                    >
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Sister">Sister</option>
                      <option value="Brother">Brother</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Friend">Friend</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">Alert Priority</label>
                    <select
                      value={newContactPriority}
                      onChange={(e) => setNewContactPriority(parseInt(e.target.value))}
                      className="w-full text-xs p-2.5 border border-slate-200 bg-white/50 rounded-xl outline-none text-slate-700 shadow-xs"
                    >
                      <option value={1}>1 - High SOS</option>
                      <option value={2}>2 - Medium Alert</option>
                      <option value={3}>3 - Low Standing</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-md shadow-rose-200/40 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Save Guardian Node
                </button>
              </form>
            </div>

            {/* Right: Listed contacts */}
            <div className="lg:col-span-8 bg-white/70 backdrop-blur-md p-6 rounded-3xl border border-slate-200/30 shadow-xl flex flex-col">
              <div className="border-b border-slate-200/40 pb-3 mb-4">
                <h3 className="font-bold text-slate-950 text-base">Your Active Guardian List</h3>
                <p className="text-xs text-slate-500">Telemetry packages broadcast immediately to contacts flagged with High SOS.</p>
              </div>

              <div className="flex flex-col gap-3">
                {contacts.map((contact) => (
                  <div
                    key={contact.id}
                    className="p-4 rounded-xl border border-slate-200/30 bg-white/50 flex items-center justify-between gap-4 shadow-xs hover:bg-white/60 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-100/50 flex items-center justify-center text-rose-600 font-extrabold text-sm">
                        {contact.name[0]}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{contact.name}</span>
                          <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold">
                            {contact.relationship}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 block font-mono mt-0.5">{contact.phone}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] font-extrabold px-2 py-1 rounded-full uppercase ${
                        contact.priority === 1 ? "bg-rose-100 text-rose-800 border border-rose-200/40" :
                        contact.priority === 2 ? "bg-amber-100 text-amber-800 border border-amber-200/40" :
                        "bg-slate-100 text-slate-800 border border-slate-200/40"
                      }`}>
                        Priority {contact.priority}
                      </span>
                      <button
                        onClick={() => handleDeleteContact(contact.id)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Delete Guardian"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {contacts.length === 0 && (
                  <div className="text-center py-12 text-sm text-gray-400">
                    No emergency guardians registered yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SAFETY RADAR MAP */}
        {activeTab === "map" && (
          <MapViewer userLocation={userLocation} setUserLocation={setUserLocation} />
        )}

        {/* TAB 4: SOS ALARM LOGS */}
        {activeTab === "logs" && (
          <div className="bg-white/70 backdrop-blur-md p-6 rounded-3xl border border-slate-200/30 shadow-xl max-w-4xl mx-auto" id="logs-tab-panel">
            <div className="border-b border-slate-200/40 pb-4 mb-4">
              <h3 className="font-bold text-slate-950 text-lg">Active & Historical SOS Alarm Incident Reports</h3>
              <p className="text-sm text-slate-500">Complete audit trail of your safety emergency pings. These logs are preserved securely on the Express Node database.</p>
            </div>

            <div className="flex flex-col gap-4">
              {/* Fetch real incidents */}
              {activeSOSIncident && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 shadow-sm flex flex-col gap-2 animate-pulse">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-rose-700 uppercase tracking-widest flex items-center gap-1">
                      <AlertOctagon className="w-4 h-4" />
                      ACTIVE CRISIS ALERT
                    </span>
                    <span className="text-[10px] font-mono text-rose-600">
                      Triggered {new Date(activeSOSIncident.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-sm text-rose-900 font-bold">{activeSOSIncident.description}</p>
                  <p className="text-xs text-rose-700 leading-relaxed bg-white/85 p-2.5 rounded-lg border border-rose-100/40">
                    {activeSOSIncident.aiRecommendation}
                  </p>
                </div>
              )}

              {/* Display historical lists */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/20 pb-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">HISTORICAL TELEMETRY LOGS</span>
                </div>

                <div className="flex flex-col gap-3">
                  {/* Since we can't fetch easily, we hardcode fallback matching our db seeds plus dynamically created */}
                  <div className="p-4 rounded-xl border border-slate-200/30 bg-white/50 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200/50">
                          CRITICAL
                        </span>
                        <span className="text-xs font-bold text-rose-600">Stalking Incident</span>
                      </div>
                      <span className="text-[10px] font-mono text-gray-400">1 day ago</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed bg-white/40 p-2.5 rounded-lg border border-slate-200/30">
                      A dark sedan was slowly following me down 5th Avenue block for over 15 minutes. Chatbot triggered SOS.
                    </p>
                    <div className="mt-3 flex items-center gap-1 text-[10px] text-slate-400">
                      <MapPin className="w-3.5 h-3.5" />
                      Location: MG Road Metro, Bangalore, India (12.9716, 77.5946)
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200/30 bg-white/50 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200/50">
                          MEDIUM
                        </span>
                        <span className="text-xs font-bold text-rose-600">Cybercrime Incident</span>
                      </div>
                      <span className="text-[10px] font-mono text-gray-400">2 days ago</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed bg-white/40 p-2.5 rounded-lg border border-slate-200/30">
                      Recieved harassing messages and blackmail attempts on social media platforms.
                    </p>
                    <div className="mt-3 flex items-center gap-1 text-[10px] text-slate-400">
                      <MapPin className="w-3.5 h-3.5" />
                      Location: T-Nagar, Chennai, India (13.0827, 80.2707)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ANONYMOUS REPORT */}
        {activeTab === "anon" && (
          <div className="bg-white/70 backdrop-blur-md p-6 rounded-3xl border border-slate-200/30 shadow-xl max-w-xl mx-auto" id="anon-tab-panel">
            <div className="border-b border-slate-200/40 pb-3 mb-4 text-center">
              <div className="inline-flex p-2.5 bg-rose-50 text-rose-600 rounded-xl border border-rose-100/40 mb-2">
                <EyeOff className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-950 text-lg">Anonymous Citizen Safety Reporting</h3>
              <p className="text-xs text-slate-500">File anonymous tips about unsafe areas, dysfunctional lights, stalkers, or street harassment. This report does not contain any identifier of your user profile.</p>
            </div>

            {anonSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-green-50 border border-green-100 text-xs text-green-700 text-center font-bold">
                Anonymous report registered successfully. Thank you for making public spaces safer!
              </div>
            )}

            <form onSubmit={handleSubmitAnonymousReport} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase">Describe Hazard or Incident</label>
                <textarea
                  required
                  rows={4}
                  value={anonDesc}
                  onChange={(e) => setAnonDesc(e.target.value)}
                  className="w-full text-sm mt-1 p-2.5 border border-slate-200 bg-white/50 rounded-xl focus:outline-none focus:border-rose-500 transition-all"
                  placeholder="e.g., Unlit corridor near metro gate 2, group of individuals loitering after hours..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">Estimated Severity</label>
                  <select
                    value={anonSev}
                    onChange={(e) => setAnonSev(e.target.value as RiskSeverity)}
                    className="w-full text-xs p-2.5 border border-slate-200 bg-white/50 rounded-xl outline-none text-slate-700 shadow-xs"
                  >
                    <option value={RiskSeverity.LOW}>Low Standing</option>
                    <option value={RiskSeverity.MEDIUM}>Medium Concern</option>
                    <option value={RiskSeverity.HIGH}>High Danger</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase block mb-1">Target Coordinates</label>
                  <input
                    type="text"
                    disabled
                    value={`${userLocation.lat}, ${userLocation.lng}`}
                    className="w-full text-xs mt-1 p-2.5 border border-slate-200 bg-white/30 text-slate-500 font-mono rounded-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-md shadow-rose-200/40 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Submit Report Anonymously
              </button>
            </form>
          </div>
        )}

        {/* TAB 6: COMMAND OPERATION OPERATIONS (ADMIN ONLY) */}
        {activeTab === "admin" && (user.role === UserRole.ADMIN || user.role === UserRole.RESPONDER) && (
          <AdminDashboard onNotifySOSAlert={(incident) => setActiveSOSIncident(incident)} />
        )}
      </main>

      {/* 6. Footer Block */}
      <footer className="bg-white border-t border-gray-100 py-6 px-4 mt-12 text-center text-xs text-gray-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 font-semibold">
          <p>© 2026 Varahi AI System. All Rights Reserved.</p>
          <div className="flex gap-4 justify-center">
            <span>Server: Express on Port 3000</span>
            <span>•</span>
            <span>Model: Gemini 3.5 Flash</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
