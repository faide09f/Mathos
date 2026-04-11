import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Star, Zap, Medal, Crown } from "lucide-react";
import { motion } from "framer-motion";

export default function Leaderboard() {
  const { profile } = useOutletContext();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("global");
  const isTeacher = profile?.role === "teacher";

  useEffect(() => {
    async function loadClasses() {
      if (!profile) return;
      if (isTeacher) {
        const cls = await base44.entities.Classroom.filter({ teacher_email: profile.user_email });
        setClasses(cls);
      } else {
        const all = await base44.entities.Classroom.list();
        const mine = all.filter(c => c.student_emails?.includes(profile.user_email));
        setClasses(mine);
      }
    }
    loadClasses();
  }, [profile]);

  useEffect(() => {
    async function load() {
      if (!profile) return;
      setLoading(true);

      // Sync current user's stats (students only)
      if (!isTeacher) {
        const topicsData = await base44.entities.TopicProgress.filter({ user_email: profile.user_email });
        const mastered = topicsData.filter(t => t.mastery_percent >= 100).length;
        const existing = await base44.entities.Leaderboard.filter({ user_email: profile.user_email });
        const payload = {
          user_email: profile.user_email,
          full_name: profile.full_name || profile.user_email?.split("@")[0],
          total_stars: profile.total_stars || 0,
          mastery_points: profile.mastery_points || 0,
          topics_mastered: mastered,
        };
        if (existing.length > 0) {
          await base44.entities.Leaderboard.update(existing[0].id, payload);
        } else {
          await base44.entities.Leaderboard.create(payload);
        }
      }

      let result;
      if (selectedClassId === "global") {
        result = await base44.entities.Leaderboard.list("-mastery_points", 50);
      } else {
        const cls = classes.find(c => c.id === selectedClassId);
        const emails = cls?.student_emails || [];
        if (emails.length === 0) {
          setEntries([]);
          setLoading(false);
          return;
        }
        const allEntries = await base44.entities.Leaderboard.list("-mastery_points", 200);
        result = allEntries.filter(e => emails.includes(e.user_email));
      }

      setEntries(result);
      setLoading(false);
    }
    load();
  }, [profile, selectedClassId, classes]);

  const rankIcon = (rank) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-slate-400" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="text-sm font-bold text-muted-foreground w-5 text-center">#{rank}</span>;
  };

  const rankBg = (rank, isMe) => {
    if (isMe) return "bg-primary/10 border-primary/30 border";
    if (rank === 1) return "bg-yellow-50 border-yellow-200 border";
    if (rank === 2) return "bg-slate-50 border-slate-200 border";
    if (rank === 3) return "bg-amber-50 border-amber-200 border";
    return "bg-card";
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-yellow-50 flex items-center justify-center">
              <Trophy className="w-6 h-6 text-yellow-500" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">Leaderboard</h1>
              <p className="text-sm text-muted-foreground">
                {selectedClassId === "global" ? "All students ranked by mastery" : "Class ranking"}
              </p>
            </div>
          </div>
          {classes.length > 0 && (
            <Select value={selectedClassId} onValueChange={setSelectedClassId}>
              <SelectTrigger className="w-48 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="global">🌍 All Students</SelectItem>
                {classes.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.class_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* My rank card (students only) */}
        {!isTeacher && profile && (() => {
          const myRank = entries.findIndex(e => e.user_email === profile.user_email) + 1;
          return myRank > 0 ? (
            <Card className="border-primary/20 bg-primary/5 mb-6">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
                    #{myRank}
                  </div>
                  <div>
                    <p className="font-bold text-sm">Your Rank</p>
                    <p className="text-xs text-muted-foreground">{profile.mastery_points || 0} mastery points</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm font-medium">
                  <span className="flex items-center gap-1 text-amber-600"><Star className="w-4 h-4 fill-amber-400 text-amber-400" />{profile.total_stars || 0}</span>
                  <span className="flex items-center gap-1 text-primary"><Zap className="w-4 h-4" />{profile.mastery_points || 0}</span>
                </div>
              </CardContent>
            </Card>
          ) : null;
        })()}

        {loading ? (
          <div className="space-y-3">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="h-16 bg-secondary animate-pulse rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = entry.user_email === profile?.user_email;
              const displayName = entry.full_name || entry.user_email.split("@")[0];
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className={`flex items-center gap-4 p-4 rounded-xl ${rankBg(rank, isMe)}`}
                >
                  <div className="flex items-center justify-center w-6">{rankIcon(rank)}</div>
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-blue-700 flex items-center justify-center text-white font-bold text-sm uppercase flex-shrink-0">
                    {displayName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{displayName}{isMe && <span className="ml-2 text-xs text-primary font-medium">(you)</span>}</p>
                    <p className="text-xs text-muted-foreground">{entry.topics_mastered || 0} topics mastered</p>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium flex-shrink-0">
                    <span className="flex items-center gap-1 text-amber-600"><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />{entry.total_stars || 0}</span>
                    <span className="flex items-center gap-1 text-primary"><Zap className="w-3.5 h-3.5" />{entry.mastery_points || 0}</span>
                  </div>
                </motion.div>
              );
            })}
            {entries.length === 0 && (
              <div className="text-center py-16 text-muted-foreground">
                <Trophy className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>No entries yet for this selection.</p>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}