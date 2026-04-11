import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ClipboardList, Plus, Loader2, CheckCircle2, Trash2,
  BookOpen, Target, Zap, Users
} from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function TeacherTopicPanel({ topic, profile }) {
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    classroom_id: "",
    title: "",
    description: "",
    due_date: "",
    difficulty: "medium",
    question_count: "5",
  });

  useEffect(() => {
    loadData();
  }, [topic]);

  const loadData = async () => {
    setLoading(true);
    const [cls, assigns] = await Promise.all([
      base44.entities.Classroom.filter({ teacher_email: profile.user_email }),
      base44.entities.Assignment.filter({ topic_id: topic.id }),
    ]);
    setClasses(cls);
    setAssignments(assigns.filter(a => cls.some(c => c.id === a.classroom_id)));
    setLoading(false);
  };

  const createAssignment = async () => {
    if (!form.classroom_id || !form.title) return;
    setCreating(true);

    const difficultyDesc = form.difficulty === "easy"
      ? "simple, beginner-friendly"
      : form.difficulty === "hard"
      ? "challenging, advanced"
      : "moderate";

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Generate ${form.question_count} multiple choice math questions about "${topic.name}" in mathematics.
      Difficulty: ${difficultyDesc}. Category: ${topic.category}.
      ${form.description ? `Teacher's notes: ${form.description}` : ""}
      Each question should have 4 options with one correct answer. Make questions clear and educational.`,
      response_json_schema: {
        type: "object",
        properties: {
          questions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                question: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                correct_answer: { type: "string" },
                explanation: { type: "string" }
              }
            }
          }
        }
      }
    });

    await base44.entities.Assignment.create({
      classroom_id: form.classroom_id,
      teacher_email: profile.user_email,
      title: form.title,
      topic_id: topic.id,
      topic_name: topic.name,
      description: form.description,
      due_date: form.due_date,
      questions: result.questions || [],
    });

    setForm({ classroom_id: "", title: "", description: "", due_date: "", difficulty: "medium", question_count: "5" });
    setCreating(false);
    await loadData();
    toast.success("Assignment created and sent to class!");
  };

  const deleteAssignment = async (id) => {
    await base44.entities.Assignment.delete(id);
    await loadData();
    toast.success("Assignment deleted.");
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  const getClassName = (id) => classes.find(c => c.id === id)?.class_name || id;

  return (
    <div className="space-y-6">
      {/* Create Assignment */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Plus className="w-4 h-4 text-primary" />
            </div>
            <h3 className="font-bold text-base">Create New Assignment</h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Assign to Class *</Label>
              {classes.length === 0 ? (
                <p className="text-sm text-muted-foreground bg-secondary rounded-xl p-3">
                  No classes yet. <a href="/my-classes" className="text-primary underline">Create a class first.</a>
                </p>
              ) : (
                <Select value={form.classroom_id} onValueChange={v => setForm({ ...form, classroom_id: v })}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        <div className="flex items-center gap-2">
                          <Users className="w-3 h-3" />
                          {c.class_name} ({c.student_emails?.length || 0} students)
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Assignment Title *</Label>
              <Input
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder={`e.g., ${topic.name} Practice`}
                className="rounded-xl"
              />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Difficulty Level</Label>
              <div className="flex gap-2">
                {["easy", "medium", "hard"].map(d => (
                  <button
                    key={d}
                    onClick={() => setForm({ ...form, difficulty: d })}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border-2 transition-all capitalize ${
                      form.difficulty === d
                        ? d === "easy" ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                          : d === "hard" ? "border-red-400 bg-red-50 text-red-700"
                          : "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/40"
                    }`}
                  >
                    {d === "easy" ? "🟢" : d === "hard" ? "🔴" : "🟡"} {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Number of Questions</Label>
              <div className="flex gap-2">
                {["3", "5", "10"].map(n => (
                  <button
                    key={n}
                    onClick={() => setForm({ ...form, question_count: n })}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border-2 transition-all ${
                      form.question_count === n
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/40"
                    }`}
                  >
                    {n} Qs
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Instructions / Notes (optional)</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Any special notes for students or focus areas..."
                className="rounded-xl resize-none"
                rows={2}
              />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground mb-1.5 block">Due Date (optional)</Label>
              <Input
                type="date"
                value={form.due_date}
                onChange={e => setForm({ ...form, due_date: e.target.value })}
                className="rounded-xl"
              />
            </div>
          </div>

          <Button
            onClick={createAssignment}
            disabled={!form.classroom_id || !form.title || creating || classes.length === 0}
            className="mt-5 rounded-xl w-full"
          >
            {creating ? (
              <><Loader2 className="w-4 h-4 animate-spin mr-2" />Generating {form.question_count} questions...</>
            ) : (
              <><Zap className="w-4 h-4 mr-2" />Generate & Assign to Class</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Existing assignments for this topic */}
      {assignments.length > 0 && (
        <div>
          <h4 className="font-bold text-sm mb-3 text-muted-foreground uppercase tracking-wide">
            Assignments for {topic.name}
          </h4>
          <div className="space-y-3">
            {assignments.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="border-0 shadow-sm">
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                        <ClipboardList className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{a.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {getClassName(a.classroom_id)} • {a.questions?.length || 0} questions
                          {a.due_date ? ` • Due: ${a.due_date}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        <CheckCircle2 className="w-3 h-3 mr-1" />Assigned
                      </Badge>
                      <button
                        onClick={() => deleteAssignment(a.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}