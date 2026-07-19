/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum UserRole {
  USER = "User",
  ADMIN = "Admin",
  RESPONDER = "Emergency Responder"
}

export enum RiskSeverity {
  LOW = "Low",
  MEDIUM = "Medium",
  HIGH = "High",
  CRITICAL = "Critical"
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  userId: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  priority: number; // 1 = High, 2 = Medium, 3 = Low
}

export interface Incident {
  id: string;
  userId?: string; // Optional for anonymous reports
  description: string;
  chatSummary?: string;
  detectedIntent: string;
  riskScore: RiskSeverity;
  timestamp: string;
  location: {
    lat: number;
    lng: number;
    address?: string;
  };
  evidence?: {
    type: "image" | "audio" | "video";
    url: string;
    name: string;
  }[];
  emergencyContactsNotified: boolean;
  status: "Active" | "Resolved" | "Investigating" | "Dismissed";
  aiRecommendation?: string;
}

export interface AnonymousReport {
  id: string;
  description: string;
  location: {
    lat: number;
    lng: number;
    address?: string;
  };
  timestamp: string;
  evidenceUrl?: string;
  severity: RiskSeverity;
  status: "Pending" | "Reviewed" | "Actioned";
}

export interface ChatMessage {
  id: string;
  sender: "user" | "bot" | "system";
  text: string;
  timestamp: string;
  voiceUrl?: string;
  intent?: string;
  riskScore?: RiskSeverity;
}

export interface ChatSession {
  id: string;
  userId: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface SafetyResource {
  id: string;
  category: "Self-Defense" | "Legal Rights" | "Cyber Safety" | "Domestic Violence" | "Travel Safety" | "Public Transport" | "First Aid";
  title: string;
  content: string;
  tags: string[];
}

export interface NearbyService {
  id: string;
  type: "Police Station" | "Hospital" | "Safe Shelter" | "Women's Helpline";
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  distance?: number; // Calculated on the fly
}

export interface AppSettings {
  userId: string;
  autoSOSOnCriticalDistress: boolean;
  smsAlertsEnabled: boolean;
  emailAlertsEnabled: boolean;
  continuousListeningEnabled: boolean;
  language: "en" | "ta" | "hi";
}

export interface DashboardMetrics {
  totalIncidents: number;
  totalUsers: number;
  totalAnonymousReports: number;
  severityDistribution: Record<RiskSeverity, number>;
  intentDistribution: Record<string, number>;
  activeEmergencyCount: number;
}
