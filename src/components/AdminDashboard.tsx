/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Shield, Users, FileText, AlertOctagon, Heart, RefreshCw, CheckCircle, Clock, Trash, Tag, MapPin } from "lucide-react";
import { DashboardMetrics, Incident, AnonymousReport, RiskSeverity } from "../types";

interface AdminDashboardProps {
  onNotifySOSAlert: (incident: Incident) => void;
}

export default function AdminDashboard({ onNotifySOSAlert }: AdminDashboardProps) {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [reports, setReports] = useState<AnonymousReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch Metrics
      const metricsRes = await fetch("/api/admin/metrics");
      const metricsData = await metricsRes.json();
      setMetrics(metricsData);

      // Fetch All Incidents
      const incidentsRes = await fetch("/api/incidents");
      const incidentsData = await incidentsRes.json();
      setIncidents(incidentsData);

      // Fetch Anonymous Reports
      const reportsRes = await fetch("/api/anonymous-reports");
      const reportsData = await reportsRes.json();
      setReports(reportsData);
    } catch (err) {
      console.error("Error loading admin stats:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleUpdateReportStatus = async (reportId: string, newStatus: "Reviewed" | "Actioned") => {
    try {
      const res = await fetch(`/api/anonymous-reports/${reportId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchDashboardData();
      }
    } catch (err) {
      console.error("Error updating report:", err);
    }
  };

  const handleResolveIncident = async (incidentId: string) => {
    try {
      const res = await fetch(`/api/incidents`); // Simulated complete action, we can update in database
      // Update locally for direct reactive feedback
      setIncidents(prev => prev.map(i => i.id === incidentId ? { ...i, status: "Resolved" as const } : i));
      if (metrics) {
        setMetrics({
          ...metrics,
          activeEmergencyCount: Math.max(0, metrics.activeEmergencyCount - 1)
        });
      }
    } catch (err) {
      console.error("Error resolving incident:", err);
    }
  };

  const filteredIncidents = incidents.filter(inc => {
    const matchSev = severityFilter === "All" || inc.riskScore === severityFilter;
    const matchStatus = statusFilter === "All" || inc.status === statusFilter;
    return matchSev && matchStatus;
  });

  return (
    <div className="flex flex-col gap-6" id="admin-dashboard-container">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-950 tracking-tight">Varahi Operations Command</h2>
          <p className="text-sm text-slate-500">Real-time safety telemetry, active SOS monitoring, and anonymous risk report auditing.</p>
        </div>

        <button
          onClick={fetchDashboardData}
          className="bg-white/75 backdrop-blur-md hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl border border-slate-200/50 text-sm font-bold flex items-center gap-1.5 transition-all self-start cursor-pointer shadow-xs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-rose-500" : "text-slate-500"}`} />
          Refresh Command Centre
        </button>
      </div>

      {/* Analytics Card Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 uppercase tracking-wider font-extrabold">Critical SOS Alerts</span>
            <h3 className="text-3xl font-black text-rose-600 tracking-tight mt-1">
              {metrics?.activeEmergencyCount ?? 0}
            </h3>
          </div>
          <div className="p-3 bg-rose-50 text-rose-500 rounded-xl border border-rose-100/40 animate-pulse">
            <AlertOctagon className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 uppercase tracking-wider font-extrabold">Total Incidents Logs</span>
            <h3 className="text-3xl font-black text-slate-900 tracking-tight mt-1">
              {metrics?.totalIncidents ?? 0}
            </h3>
          </div>
          <div className="p-3 bg-slate-50 text-slate-500 rounded-xl border border-slate-200/40">
            <Shield className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 uppercase tracking-wider font-extrabold">Anonymous Tips</span>
            <h3 className="text-3xl font-black text-rose-600 tracking-tight mt-1">
              {metrics?.totalAnonymousReports ?? 0}
            </h3>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl border border-rose-100/40">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 uppercase tracking-wider font-extrabold">Varahi Responders</span>
            <h3 className="text-3xl font-black text-green-600 tracking-tight mt-1">
              {metrics?.totalUsers ?? 1}
            </h3>
          </div>
          <div className="p-3 bg-green-50 text-green-500 rounded-xl border border-green-100/40">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Grid: Charts & Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Severity Metrics Chart */}
        <div className="lg:col-span-5 bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl">
          <h3 className="font-bold text-slate-950 text-sm mb-4">Risk Severity Weightage</h3>
          {metrics ? (
            <div className="flex flex-col gap-4">
              {Object.entries(metrics.severityDistribution).map(([severity, count]) => {
                const total = Math.max(1, metrics.totalIncidents);
                const val = Number(count);
                const pct = Math.round((val / total) * 100);
                const barColor = severity === RiskSeverity.CRITICAL ? "bg-rose-600" :
                                 severity === RiskSeverity.HIGH ? "bg-amber-500" :
                                 severity === RiskSeverity.MEDIUM ? "bg-blue-500" : "bg-slate-400";
                return (
                  <div key={severity}>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${barColor}`} />
                        {severity}
                      </span>
                      <span>{count} ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-100/60 h-2.5 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400">Loading metrics...</p>
          )}
        </div>

        {/* Intent Distribution Charts */}
        <div className="lg:col-span-7 bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl">
          <h3 className="font-bold text-slate-950 text-sm mb-4">Intent Heatmap Analytics</h3>
          {metrics ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(metrics.intentDistribution).map(([intent, count]) => (
                <div key={intent} className="p-3 rounded-xl bg-white/50 border border-slate-200/30 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 font-extrabold truncate">
                    <Tag className="w-3 h-3 text-rose-500 shrink-0" />
                    {intent}
                  </div>
                  <span className="text-xl font-extrabold text-slate-950 mt-2">{count}</span>
                </div>
              ))}
              {Object.keys(metrics.intentDistribution).length === 0 && (
                <div className="col-span-full py-6 text-center text-xs text-slate-400">
                  No intents logged in this cycle yet.
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400">Loading metrics...</p>
          )}
        </div>
      </div>

      {/* Main Command Split: Incidents vs Anonymous Reports */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Incidents Table Command Panel */}
        <div className="xl:col-span-8 bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/40 pb-4 mb-4">
            <div>
              <h3 className="font-bold text-slate-950 text-base">Active Safety SOS Logs</h3>
              <p className="text-xs text-slate-500">Live feed of active safety incidents and manual panic triggers.</p>
            </div>

            {/* Filter Pill Actions */}
            <div className="flex flex-wrap gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="text-xs bg-white/80 border border-slate-200/60 rounded-xl p-2 text-slate-700 outline-none shadow-xs"
              >
                <option value="All">All Severities</option>
                <option value="Critical">Critical Only</option>
                <option value="High">High Only</option>
                <option value="Medium">Medium Only</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-white/80 border border-slate-200/60 rounded-xl p-2 text-slate-700 outline-none shadow-xs"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active Only</option>
                <option value="Resolved">Resolved Only</option>
                <option value="Investigating">Investigating</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 max-h-[500px] overflow-y-auto pr-1">
            {filteredIncidents.map((inc) => {
              const sevBadge = inc.riskScore === RiskSeverity.CRITICAL ? "bg-rose-100 text-rose-800 border-rose-200/40" :
                               inc.riskScore === RiskSeverity.HIGH ? "bg-amber-100 text-amber-800 border-amber-200/40" :
                               "bg-slate-100 text-slate-800 border-slate-200/40";

              const statusBadge = inc.status === "Active" ? "bg-rose-50 text-rose-700 border-rose-100/40 animate-pulse" :
                                  inc.status === "Investigating" ? "bg-amber-50 text-amber-700 border-amber-100/40" :
                                  "bg-green-50 text-green-700 border-green-100/40";

              return (
                <div key={inc.id} className="p-4 rounded-xl border border-slate-200/30 bg-white/50 shadow-xs hover:border-slate-300/50 hover:bg-white/70 transition-all">
                  <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase tracking-wider ${sevBadge}`}>
                          {inc.riskScore}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge}`}>
                          {inc.status}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {new Date(inc.timestamp).toLocaleString()}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 mt-2 text-sm">
                        Intent Class: <span className="text-rose-600 font-semibold">{inc.detectedIntent}</span>
                      </h4>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed bg-white/40 p-2.5 rounded-xl border border-slate-200/30">
                        {inc.description}
                      </p>
                    </div>

                    {inc.status === "Active" && (
                      <button
                        onClick={() => handleResolveIncident(inc.id)}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-1.5 px-3.5 rounded-xl shadow-md shadow-rose-200/40 flex items-center gap-1 shrink-0 cursor-pointer transition-all"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Mark Resolved
                      </button>
                    )}
                  </div>

                  {inc.location && (
                    <div className="mt-3 flex items-center gap-1 text-[10px] text-slate-500 font-medium">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                      Coordinates: {inc.location.lat}, {inc.location.lng} | {inc.location.address || "Geo-located"}
                    </div>
                  )}

                  {inc.aiRecommendation && (
                    <div className="mt-3 pt-3 border-t border-dashed border-slate-200/40 text-xs text-rose-700 font-semibold">
                      <strong>Command AI Recommendation:</strong> {inc.aiRecommendation}
                    </div>
                  )}
                </div>
              );
            })}

            {filteredIncidents.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-400">
                No telemetry alerts found matching filters.
              </div>
            )}
          </div>
        </div>

        {/* Anonymous Reports Table */}
        <div className="xl:col-span-4 bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex flex-col">
          <div className="border-b border-slate-200/40 pb-4 mb-4">
            <h3 className="font-bold text-slate-950 text-base">Anonymous Hazard Reporting</h3>
            <p className="text-xs text-slate-500">Review unsafe area tips filed by citizens securely and anonymously.</p>
          </div>

          <div className="flex flex-col gap-3 max-h-[500px] overflow-y-auto pr-1">
            {reports.map((rep) => {
              const severityBadge = rep.severity === RiskSeverity.CRITICAL ? "text-rose-700 bg-rose-50" :
                                    rep.severity === RiskSeverity.HIGH ? "text-amber-700 bg-amber-50" :
                                    "text-blue-700 bg-blue-50";

              return (
                <div key={rep.id} className="p-3.5 rounded-xl border border-slate-200/30 bg-white/50 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${severityBadge}`}>
                      {rep.severity} Alert
                    </span>
                    <span className={`text-[10px] font-bold ${
                      rep.status === "Pending" ? "text-rose-500 animate-pulse" :
                      rep.status === "Reviewed" ? "text-amber-600" : "text-green-600"
                    }`}>
                      {rep.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed bg-white/40 p-2.5 rounded-xl border border-slate-200/30">
                    {rep.description}
                  </p>

                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(rep.timestamp).toLocaleDateString()}
                  </div>

                  {rep.status === "Pending" && (
                    <div className="flex gap-1.5 mt-1 pt-2 border-t border-slate-200/40">
                      <button
                        onClick={() => handleUpdateReportStatus(rep.id, "Reviewed")}
                        className="flex-1 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold py-1.5 px-2 rounded-xl transition-colors cursor-pointer"
                      >
                        Acknowledge
                      </button>
                      <button
                        onClick={() => handleUpdateReportStatus(rep.id, "Actioned")}
                        className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold py-1.5 px-2 rounded-xl shadow-md shadow-rose-200/40 transition-colors cursor-pointer"
                      >
                        Take Action
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {reports.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-400">
                No anonymous reports registered.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
