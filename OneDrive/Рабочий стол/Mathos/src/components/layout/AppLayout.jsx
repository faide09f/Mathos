import React, { useState, useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import AppSidebar from "./AppSidebar";
import GroupChat from "@/components/chat/GroupChat";

export default function AppLayout() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Try instant load from cache first
    const cached = localStorage.getItem("mathos_profile");
    if (cached) {
      try {
        setProfile(JSON.parse(cached));
        setLoading(false);
      } catch (_) {}
    }

    async function load() {
      try {
        const user = await base44.auth.me();
        const profiles = await base44.entities.UserProfile.filter({ user_email: user.email });
        if (profiles.length === 0 || !profiles[0].onboarding_complete) {
          localStorage.removeItem("mathos_profile");
          navigate("/onboarding");
          return;
        }
        const p = { ...profiles[0], full_name: user.full_name || user.email.split("@")[0] };
        localStorage.setItem("mathos_profile", JSON.stringify(p));
        localStorage.setItem("mathos_onboarded", "true");
        setProfile(p);
      } catch (e) {
        localStorage.removeItem("mathos_profile");
        localStorage.removeItem("mathos_onboarded");
        navigate("/");
        return;
      }
      setLoading(false);
    }
    load();
  }, [navigate]);

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        <AppSidebar profile={profile} />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 h-full w-64">
            <AppSidebar profile={profile} onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <div className="md:hidden flex items-center justify-between p-4 border-b bg-card">
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <span className="font-bold">Mathos</span>
          <div className="w-10" />
        </div>

        <main className="flex-1 overflow-y-auto">
          <Outlet context={{ profile, setProfile }} />
        </main>
        <GroupChat profile={profile} />
      </div>
    </div>
  );
}