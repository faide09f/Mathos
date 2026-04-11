import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from "recharts";
import { BarChart2, Users, TrendingUp, Trophy, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export default function Statistics() {
  const { profile } = useOutletContext();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [classroom, setClassroom] = useState(null);
  const [studentProgress, setStudentProgress] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [classLoading, setClassLoading] = useState(true);

  useEffect(() => {
    base44.entities.Classroom.filter({ teacher_email: profile.user_email }).then(cls => {
      setClasses(cls);
      if (cls.length > 0) setSelectedClassId(cls[0].id);
      setClassLoading(false);
    });
  }, [profile]);

  useEffect(() => {
    if (!selectedClassId) return;
    setLoading(true);
    async function loadClassData() {
      const cls = classes.find(c => c.id === selectedClassId);
      setClassroom(cls);

      const students = cls?.student_emails || [];
      // Load all topic progress for students in this class
      let allProgress = [];
      for (const email of students) {
        const prog = await base44.entities.TopicProgress.filter({ user_email: email });
        allProgress.push({ email, progress: prog });
      }
      setStudentProgress(allProgress);

      const assigns = await base44.entities.Assignment.filter({ classroom_id: selectedClassId });
      setAssignments(assigns);

      let allSubs = [];
      for (const a of assigns) {
        const s = await base44.entities.AssignmentSubmission.filter({ assignment_id: a.id });
        allSubs = [...allSubs, ...s];
      }
      setSubmissions(allSubs);
      setLoading(false);
    }
    loadClassData();
  }, [selectedClassId, classes]);

  // Build per-student growth line data (topic mastery over their topics)
  const colors = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

  // Build chart data: per student overall mastery
  const studentMasteryData = studentProgress.map(({ email, progress }) => {
    const avgMastery = progress.length > 0
      ? Math.round(progress.reduce((s, p) => s + (p.mastery_percent || 0), 0) / progress.length)
      : 0;
    const totalStars = progress.reduce((s, p) => s + (p.stars_earned || 0), 0);
    const topicsMastered = progress.filter(p => (p.mastery_percent || 0) >= 80).length;
    return { name: email.split("@")[0], mastery: avgMastery, stars: totalStars, topics: topicsMastered };
  });

  // Line chart: each student as a line, x-axis = topic name, y-axis = mastery
  const allTopicIds = [...new Set(studentProgress.flatMap(({ progress }) => progress.map(p => p.topic_id)))];
  const lineChartData = allTopicIds.slice(0, 12).map(tid => {
    const row = { topic: studentProgress[0]?.progress.find(p => p.topic_id === tid)?.topic_name || tid.split("_").slice(-1)[0] };
    studentProgress.forEach(({ email, progress }) => {
      const prog = progress.find(p => p.topic_id === tid);
      row[email.split("@")[0]] = prog?.mastery_percent || 0;
    });
    return row;
  });

  // Assignment submission rates
  const assignmentData = assignments.map(a => {
    const subs = submissions.filter(s => s.assignment_id === a.id);
    const avgScore = subs.length > 0
      ? Math.round(subs.reduce((s, sub) => s + ((sub.score / (sub.total || 1)) * 100), 0) / subs.length)
      : 0;
    return {
      name: a.title.length > 15 ? a.title.slice(0, 15) + "…" : a.title,
      submissions: subs.length,
      avgScore,
      total: classroom?.student_emails?.length || 0,
    };
  });

  const totalStudents = classroom?.student_emails?.length || 0;
  const totalSubmissions = submissions.length;
  const avgClassMastery = studentMasteryData.length > 0
    ? Math.round(studentMasteryData.reduce((s, d) => s + d.mastery, 0) / studentMasteryData.length)
    : 0;
  const topStudent = studentMasteryData.sort((a, b) => b.mastery - a.mastery)[0];

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center">
              <BarChart2 className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">Class Statistics</h1>
              <p className="text-sm text-muted-foreground">Track your students' progress and performance</p>
            </div>
          </div>

          {classLoading ? (
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          ) : (
            <Select value={selectedClassId} onValueChange={setSelectedClassId}>
              <SelectTrigger className="w-56 rounded-xl">
                <SelectValue placeholder="Select a class" />
              </SelectTrigger>
              <SelectContent>
                {classes.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.class_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {classes.length === 0 && !classLoading && (
          <Card className="border-0 shadow-sm">
            <CardContent className="p-12 text-center">
              <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="font-semibold text-muted-foreground">No classes yet. Create a class first.</p>
            </CardContent>
          </Card>
        )}

        {loading && selectedClassId && (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}

        {!loading && selectedClassId && classroom && (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {[
                { label: "Total Students", value: totalStudents, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
                { label: "Assignments", value: assignments.length, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
                { label: "Submissions", value: totalSubmissions, icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
                { label: "Avg Mastery", value: `${avgClassMastery}%`, icon: BarChart2, color: "text-emerald-600", bg: "bg-emerald-50" },
              ].map((stat, i) => (
                <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                  <Card className="border-0 shadow-sm">
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center`}>
                          <stat.icon className={`w-5 h-5 ${stat.color}`} />
                        </div>
                        <div>
                          <div className="text-2xl font-extrabold">{stat.value}</div>
                          <div className="text-xs text-muted-foreground">{stat.label}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            {/* Per-student growth line chart */}
            {lineChartData.length > 0 && studentProgress.length > 0 && (
              <Card className="border-0 shadow-sm mb-8">
                <CardHeader>
                  <CardTitle className="text-base font-bold">Student Progress by Topic</CardTitle>
                  <p className="text-xs text-muted-foreground">Each line = one student's mastery across topics</p>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={lineChartData} margin={{ top: 5, right: 20, left: 0, bottom: 30 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="topic" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" interval={0} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))" }} formatter={(v) => [`${v}%`, "Mastery"]} />
                      <Legend />
                      {studentProgress.map(({ email }, idx) => (
                        <Line
                          key={email}
                          type="monotone"
                          dataKey={email.split("@")[0]}
                          stroke={colors[idx % colors.length]}
                          strokeWidth={2}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Assignment performance */}

            {/* Per-student breakdown */}
            {studentMasteryData.length > 0 && (
              <Card className="border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base font-bold">Student Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[...studentMasteryData].sort((a, b) => b.mastery - a.mastery).map((s, i) => (
                    <div key={s.name} className="flex items-center gap-4">
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold truncate">{s.name}</span>
                          <span className="text-sm font-bold text-primary ml-2 flex-shrink-0">{s.mastery}%</span>
                        </div>
                        <Progress value={s.mastery} className="h-2 rounded-full" />
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0 text-xs text-muted-foreground">
                        <span>⭐ {s.stars}</span>
                        <Badge variant="secondary" className="text-xs">{s.topics} mastered</Badge>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </motion.div>
    </div>
  );
}