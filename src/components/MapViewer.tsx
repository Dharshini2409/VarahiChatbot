/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { MapPin, Navigation, Shield, Phone, Loader, Compass, AlertCircle } from "lucide-react";
import { NearbyService } from "../types";

interface MapViewerProps {
  userLocation: { lat: number; lng: number; address: string };
  setUserLocation: (loc: { lat: number; lng: number; address: string }) => void;
}

export default function MapViewer({ userLocation, setUserLocation }: MapViewerProps) {
  const [services, setServices] = useState<NearbyService[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedService, setSelectedService] = useState<NearbyService | null>(null);
  const [simulatedDirections, setSimulatedDirections] = useState<string[]>([]);
  const [customAddressInput, setCustomAddressInput] = useState(userLocation.address);

  // Fetch nearby services from the backend API based on current coordinates
  const fetchNearby = async (lat: number, lng: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/nearby?lat=${lat}&lng=${lng}`);
      const data = await res.json();
      setServices(data);
      if (data.length > 0) {
        setSelectedService(data[0]);
      }
    } catch (err) {
      console.error("Error fetching nearby services:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNearby(userLocation.lat, userLocation.lng);
  }, [userLocation.lat, userLocation.lng]);

  // Handle locating via browser geolocation API
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        // Simple mock geocode representation for realistic display
        setUserLocation({
          lat: parseFloat(latitude.toFixed(5)),
          lng: parseFloat(longitude.toFixed(5)),
          address: `Current Coordinates: ${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E`
        });
        setCustomAddressInput(`Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
      },
      (error) => {
        console.error("Geolocation error:", error);
        // Default coordinates if geolocation is blocked or unavailable
        setUserLocation({
          lat: 12.9716,
          lng: 77.5946,
          address: "M.G. Road Central District, Bangalore"
        });
        setCustomAddressInput("M.G. Road Central District, Bangalore");
      }
    );
  };

  // Generate mock walking directions from user position to selected service
  useEffect(() => {
    if (!selectedService) {
      setSimulatedDirections([]);
      return;
    }
    const dist = selectedService.distance || 1.2;
    const steps = [
      `Start walking from your current location on ${userLocation.address.split(",")[0]}.`,
      `Head towards the nearest main junction (approx 200m).`,
      `Turn ${dist > 1.5 ? "Left" : "Right"} at the public signal.`,
      `Proceed straight for ${Math.round(dist * 350)} meters, staying on well-lit, crowded walkways.`,
      `Safe Safeguard Hub: [${selectedService.name}] will be on your ${dist > 2 ? "right" : "left"} side, adjacent to public transit.`
    ];
    setSimulatedDirections(steps);
  }, [selectedService, userLocation]);

  const handleCustomLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Simulate updating location coords to a slightly offset coordinate
    const latOffset = (Math.random() - 0.5) * 0.1;
    const lngOffset = (Math.random() - 0.5) * 0.1;
    setUserLocation({
      lat: parseFloat((12.9716 + latOffset).toFixed(5)),
      lng: parseFloat((77.5946 + lngOffset).toFixed(5)),
      address: customAddressInput || "Custom Coordinates Location"
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="map-viewer-container">
      {/* Left Column: Coordinates / Controls / Listing */}
      <div className="lg:col-span-4 flex flex-col gap-5">
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl">
          <h3 className="font-bold text-slate-950 flex items-center gap-2 mb-3">
            <Compass className="w-5 h-5 text-rose-500 animate-pulse" />
            Your Safety Coordinates
          </h3>

          <form onSubmit={handleCustomLocationSubmit} className="flex flex-col gap-3">
            <div>
              <label className="text-xs text-slate-500 font-bold block mb-1">Set Active Location / Area</label>
              <div className="relative">
                <input
                  type="text"
                  value={customAddressInput}
                  onChange={(e) => setCustomAddressInput(e.target.value)}
                  className="w-full text-sm pl-8 pr-3 py-2 rounded-xl border border-slate-200/60 bg-white/50 focus:outline-none focus:border-rose-500 transition-all"
                  placeholder="Type an address or coordinates..."
                />
                <MapPin className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleLocateMe}
                className="flex-1 text-xs bg-rose-50 text-rose-600 hover:bg-rose-100 font-extrabold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-rose-100/30"
              >
                <Navigation className="w-3.5 h-3.5" />
                Capture Live GPS
              </button>
              <button
                type="submit"
                className="text-xs bg-slate-900 text-white hover:bg-slate-800 font-extrabold py-2 px-4 rounded-xl transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-200/40 text-xs text-slate-500 flex flex-col gap-1.5">
            <div className="flex justify-between">
              <span>Latitude:</span>
              <span className="font-mono font-medium text-slate-700">{userLocation.lat}</span>
            </div>
            <div className="flex justify-between">
              <span>Longitude:</span>
              <span className="font-mono font-medium text-slate-700">{userLocation.lng}</span>
            </div>
          </div>
        </div>

        {/* Nearby services list */}
        <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex-1 flex flex-col max-h-[420px]">
          <h3 className="font-bold text-slate-950 flex items-center justify-between mb-3 text-sm">
            <span>Nearest Safe Havens</span>
            <span className="text-xs font-normal text-slate-500">{services.length} locations found</span>
          </h3>

          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 py-10">
              <Loader className="w-8 h-8 animate-spin text-rose-500 mb-2" />
              <span className="text-xs">Scanning area for services...</span>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 flex flex-col gap-2.5 pr-1">
              {services.map((service) => {
                const isSelected = selectedService?.id === service.id;
                const iconColor = service.type === "Police Station" ? "text-blue-600 bg-blue-50 border-blue-100" :
                                  service.type === "Hospital" ? "text-rose-600 bg-rose-50 border-rose-100" :
                                  "text-green-600 bg-green-50 border-green-100";

                return (
                  <div
                    key={service.id}
                    onClick={() => setSelectedService(service)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-rose-50/50 border-rose-200 shadow-sm"
                        : "bg-white/50 border-slate-200/30 hover:border-slate-300/50 hover:bg-white/80"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className={`p-1.5 rounded-lg border ${iconColor} mt-0.5`}>
                        <Shield className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wide">
                            {service.type}
                          </span>
                          <span className="text-xs font-mono font-bold text-rose-600">
                            {service.distance} km
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                          {service.name}
                        </h4>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{service.address}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Visual Styled Radar Map & Directions */}
      <div className="lg:col-span-8 flex flex-col gap-5">
        {/* Visual Map Canvas Representation (Pure Custom Craft styling) */}
        <div className="bg-slate-950/90 rounded-3xl relative p-6 h-[320px] shadow-inner overflow-hidden border border-slate-800 flex items-center justify-center">
          {/* Grid lines */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:24px_24px]" />

          {/* Glowing concentric radar circles */}
          <div className="absolute w-[280px] h-[280px] rounded-full border border-rose-500/10 animate-ping [animation-duration:4s]" />
          <div className="absolute w-[240px] h-[240px] rounded-full border border-rose-500/15" />
          <div className="absolute w-[160px] h-[160px] rounded-full border border-rose-500/20" />
          <div className="absolute w-[80px]  h-[80px]  rounded-full border border-rose-500/30" />

          {/* Radar sweeping line */}
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-transparent to-rose-500/5 origin-center animate-spin [animation-duration:12s]" />

          {/* User Location Center Marker */}
          <div className="absolute flex flex-col items-center z-10">
            <div className="w-4 h-4 bg-rose-500 rounded-full border-4 border-white flex items-center justify-center shadow-lg shadow-rose-500/50 animate-pulse" />
            <span className="text-[10px] font-mono text-rose-400 font-bold bg-slate-900/90 py-0.5 px-1.5 rounded border border-rose-500/20 mt-1">
              YOU
            </span>
          </div>

          {/* Plotted nearby services relative offsets */}
          {services.map((s, index) => {
            const isSelected = selectedService?.id === s.id;
            // Map offset calculations
            const angle = (index * 72 * Math.PI) / 180;
            const radius = 40 + (s.distance || 1.2) * 50; // clamp radius visually
            const x = Math.cos(angle) * Math.min(radius, 120);
            const y = Math.sin(angle) * Math.min(radius, 120);

            const pinColor = s.type === "Police Station" ? "bg-blue-500 shadow-blue-500/40" :
                             s.type === "Hospital" ? "bg-rose-500 shadow-rose-500/40" :
                             "bg-green-500 shadow-green-500/40";

            return (
              <button
                key={s.id}
                onClick={() => setSelectedService(s)}
                style={{ transform: `translate(${x}px, ${y}px)` }}
                className={`absolute p-1 rounded-full border transition-all hover:scale-125 z-10 cursor-pointer ${
                  isSelected
                    ? "border-white bg-white scale-110"
                    : "border-slate-800 bg-slate-900"
                }`}
                title={s.name}
              >
                <div className={`w-3.5 h-3.5 rounded-full ${pinColor} flex items-center justify-center shadow-md`}>
                  <Shield className="w-2 h-2 text-white" />
                </div>
              </button>
            );
          })}

          {/* Bottom Left Watermark */}
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-xs py-1 px-2.5 rounded-xl border border-slate-800">
            <Shield className="w-3.5 h-3.5 text-rose-500" />
            <span className="text-[9px] font-mono text-slate-400 tracking-wider font-semibold">SAFEGUARD AREA RADAR</span>
          </div>

          {/* Bottom Right coordinates display */}
          <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur-xs py-1 px-2.5 rounded-lg border border-slate-800 font-mono text-[9px] text-slate-400">
            RAD: {userLocation.lat}, {userLocation.lng}
          </div>
        </div>

        {/* Selected safe haven info & walking route directions */}
        {selectedService && (
          <div className="bg-white/70 backdrop-blur-md p-5 rounded-3xl border border-slate-200/30 shadow-xl flex-1 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/40 pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                    selectedService.type === "Police Station" ? "bg-blue-50 text-blue-700 border border-blue-100/40" :
                    selectedService.type === "Hospital" ? "bg-rose-50 text-rose-700 border border-rose-100/40" :
                    "bg-green-50 text-green-700 border border-green-100/40"
                  }`}>
                    {selectedService.type}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-500">
                    Est. {selectedService.distance} km away
                  </span>
                </div>
                <h3 className="font-bold text-lg text-slate-950 mt-1">{selectedService.name}</h3>
                <p className="text-sm text-slate-500">{selectedService.address}</p>
              </div>

              <div className="flex gap-2">
                <a
                  href={`tel:${selectedService.phone}`}
                  className="bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 px-3 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  Call Service
                </a>
              </div>
            </div>

            {/* Directions List */}
            <div className="flex-1">
              <h4 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-rose-500" />
                Active Walking Safety Routing Directions
              </h4>

              <div className="flex flex-col gap-3">
                {simulatedDirections.map((step, idx) => (
                  <div key={idx} className="flex gap-3 items-start text-sm text-slate-600">
                    <div className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <p className="flex-1 leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5 p-3.5 rounded-xl bg-amber-50/80 backdrop-blur-xs border border-amber-200/40 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-800 leading-relaxed">
                  <strong>Travel Advisory:</strong> Walk along highly visible roadways only. If you suspect tailing, enter any busy venue or store immediately, or press the red **SOS PANIC** button to transmit coordinate data to your contacts.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
