import React, { useState, useEffect, useRef } from "react";
import { useOutletContext, useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Users, ClipboardList, Plus, Copy, ArrowLeft,
  Loader2, Star, MessageSquare, Send, MessageCircle
} from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES, getAllTopics } from "@/lib/topicsData";

export default function ClassDetail() {
  const { classId } = useParams();
  const { profile } = useOutletContext();
  const [classroom, setClassroom] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignDialog, setAssignDialog] = useState(false);
  const [creating, setCreating] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const chatBottomRef = useRef(null);
  const [form, setForm] = useState({ title: "", topic_id: "", description: "", due_date: "", difficulty: "medium", question_count: "5" });
  const [testMode, setTestMode] = useState("ai"); // "ai" | "manual"
  const [manualQuestions, setManualQuestions] = useState([{ question: "", options: ["", "", "", ""], correct_answer: "" }]);

  const allTopics = getAllTopics();

  useEffect(() => {
    loadAll();
  }, [classId]);

  // Load chat messages
  useEffect(() => {
    if (!classId) return;
    base44.entities.ChatMessage.filter({ classroom_id: classId }, "-created_date", 60).then(msgs => {
      setChatMessages(msgs.reverse());
    });
    const unsub = base44.entities.ChatMessage.subscribe((event) => {
      if (event.data?.classroom_id !== classId) return;
      if (event.type === "create") {
        setChatMessages(prev => prev.find(m => m.id === event.id) ? prev : [...prev, event.data]);
      }
    });
    return () => unsub();
  }, [classId]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatSending) return;
    setChatSending(true);
    const text = chatInput.trim();
    setChatInput("");
    await base44.entities.ChatMessage.create({
      classroom_id: classId,
      sender_email: profile.user_email,
      sender_name: profile.full_name || profile.user_email.split("@")[0],
      message: text,
    });
    setChatSending(false);
  };

  const loadAll = async () => {
    const cls = await base44.entities.Classroom.get(classId);
    setClassroom(cls);
    const assigns = await base44.entities.Assignment.filter({ classroom_id: classId });
    setAssignments(assigns);
    let allSubs = [];
    for (const a of assigns) {
      const s = await base44.entities.AssignmentSubmission.filter({ assignment_id: a.id });
      allSubs = [...allSubs, ...s];
    }
    setSubmissions(allSubs);
    setLoading(false);
  };

  const addManualQuestion = () => {
    setManualQuestions(prev => [...prev, { question: "", options: ["", "", "", ""], correct_answer: "" }]);
  };

  const updateManualQuestion = (idx, field, value) => {
    setManualQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  const updateManualOption = (qIdx, oIdx, value) => {
    setManualQuestions(prev => prev.map((q, i) => {
      if (i !== qIdx) return q;
      const opts = [...q.options];
      opts[oIdx] = value;
      return { ...q, options: opts };
    }));
  };

  const removeManualQuestion = (idx) => {
    setManualQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const createAssignment = async () => {
    setCreating(true);
    const topic = allTopics.find(t => t.id === form.topic_id);

    let questions = [];
    if (testMode === "manual") {
      questions = manualQuestions.filter(q => q.question.trim() && q.correct_answer.trim());
    } else {
      const difficultyDesc = form.difficulty === "easy" ? "simple, beginner-friendly" : form.difficulty === "hard" ? "challenging, advanced" : "moderate";
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate ${form.question_count || 5} multiple choice math questions about "${topic?.name || form.title}". Difficulty: ${difficultyDesc}. Each question should have 4 options with one correct answer.`,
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
                  correct_answer: { type: "string" }
                }
              }
            }
          }
        }
      });
      questions = result.questions || [];
    }

    await base44.entities.Assignment.create({
      classroom_id: classId,
      teacher_email: profile.user_email,
      title: form.title,
      topic_id: form.topic_id,
      topic_name: topic?.name || "",
      description: form.description,
      due_date: form.due_date,
      questions,
    });

    setForm({ title: "", topic_id: "", description: "", due_date: "", difficulty: "medium", question_count: "5" });
    setManualQuestions([{ question: "", options: ["", "", "", ""], correct_answer: "" }]);
    setTestMode("ai");
    setAssignDialog(false);
    setCreating(false);
    await loadAll();
    toast.success("Assignment created!");
  };

  const giveFeedback = async (subId, feedback, stars) => {
    await base44.entities.AssignmentSubmission.update(subId, {
      teacher_feedback: feedback,
      teacher_stars: stars,
    });
    await loadAll();
    toast.success("Feedback sent!");
  };

  if (loading) {
    return (
      <div className="p-8 flex justify-center">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  if (!classroom) return <div className="p-8">Class not found.</div>;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <Link to="/my-classes" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
        <ArrowLeft className="w-4 h-4" />Back to Classes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold">{classroom.class_name}</h1>
          <p className="text-muted-foreground mt-1">{classroom.description}</p>
          <div className="flex items-center gap-3 mt-3">
            <Badge variant="secondary" className="text-xs">
              <Users className="w-3 h-3 mr-1" />
              {classroom.student_emails?.length || 0} students
            </Badge>
            <button
              onClick={() => { navigator.clipboard.writeText(classroom.class_code); toast.success("Code copied!"); }}
              className="flex items-center gap-1 text-xs px-3 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
            >
              <Copy className="w-3 h-3" />Code: {classroom.class_code}
            </button>
          </div>
        </div>
        <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
          <DialogTrigger asChild>
            <Button className="rounded-xl">
              <Plus className="w-4 h-4 mr-2" />New Assignment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create Assignment</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="rounded-xl mt-1" placeholder="e.g., Algebra Quiz" />
            </div>
            <div>
              <Label>Topic</Label>
              <Select value={form.topic_id} onValueChange={v => setForm({ ...form, topic_id: v })}>
                <SelectTrigger className="rounded-xl mt-1"><SelectValue placeholder="Select topic" /></SelectTrigger>
                <SelectContent>
                  {allTopics.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name} ({t.category})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="rounded-xl mt-1" />
            </div>
            <div>
              <Label>Due Date</Label>
              <Input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} className="rounded-xl mt-1" />
            </div>

            {/* Mode toggle */}
            <div>
              <Label>Question Mode</Label>
              <div className="flex gap-2 mt-1">
                {[{ val: "ai", label: "🤖 AI Generate" }, { val: "manual", label: "✍️ Write Manually" }].map(m => (
                  <button key={m.val} onClick={() => setTestMode(m.val)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border-2 transition-all ${
                      testMode === m.val ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
                    }`}>{m.label}</button>
                ))}
              </div>
            </div>

            {testMode === "ai" ? (
              <>
                <div>
                  <Label>Difficulty</Label>
                  <div className="flex gap-2 mt-1">
                    {["easy", "medium", "hard"].map(d => (
                      <button key={d} onClick={() => setForm({ ...form, difficulty: d })}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border-2 transition-all capitalize ${
                          form.difficulty === d ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
                        }`}>{d}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label>Number of Questions</Label>
                  <div className="flex gap-2 mt-1">
                    {["3", "5", "10"].map(n => (
                      <button key={n} onClick={() => setForm({ ...form, question_count: n })}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border-2 transition-all ${
                          form.question_count === n ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"
                        }`}>{n} Qs</button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <Label>Questions</Label>
                {manualQuestions.map((q, qi) => (
                  <div key={qi} className="p-4 bg-secondary rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">Question {qi + 1}</span>
                      {manualQuestions.length > 1 && (
                        <button onClick={() => removeManualQuestion(qi)} className="text-xs text-destructive hover:underline">Remove</button>
                      )}
                    </div>
                    <Input
                      value={q.question}
                      onChange={e => updateManualQuestion(qi, "question", e.target.value)}
                      placeholder="Enter question..."
                      className="rounded-xl bg-card"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="relative">
                          <Input
                            value={opt}
                            onChange={e => updateManualOption(qi, oi, e.target.value)}
                            placeholder={`Option ${oi + 1}`}
                            className={`rounded-xl bg-card pr-8 ${
                              q.correct_answer === opt && opt ? "border-emerald-400 ring-1 ring-emerald-400" : ""
                            }`}
                          />
                          {opt && (
                            <button
                              onClick={() => updateManualQuestion(qi, "correct_answer", opt)}
                              className={`absolute right-2 top-1/2 -translate-y-1/2 text-xs ${
                                q.correct_answer === opt ? "text-emerald-500" : "text-muted-foreground"
                              }`}
                              title="Mark as correct"
                            >✓</button>
                          )}
                        </div>
                      ))}
                    </div>
                    {q.correct_answer && (
                      <p className="text-xs text-emerald-600 font-medium">✓ Correct: {q.correct_answer}</p>
                    )}
                  </div>
                ))}
                <button
                  onClick={addManualQuestion}
                  className="w-full py-2 rounded-xl border-2 border-dashed border-border text-sm text-muted-foreground hover:border-primary hover:text-primary transition-all"
                >+ Add Question</button>
              </div>
            )}

            <Button
              onClick={createAssignment}
              disabled={!form.title || creating || (testMode === "manual" && manualQuestions.every(q => !q.question.trim()))}
              className="w-full rounded-xl"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {creating ? (testMode === "ai" ? "Generating questions..." : "Creating...") : "Create Assignment"}
            </Button>
          </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="assignments">
        <TabsList className="bg-secondary rounded-xl p-1 mb-6">
          <TabsTrigger value="assignments" className="rounded-lg flex-1">
            <ClipboardList className="w-4 h-4 mr-2" />Assignments
          </TabsTrigger>
          <TabsTrigger value="students" className="rounded-lg flex-1">
            <Users className="w-4 h-4 mr-2" />Students
          </TabsTrigger>
          <TabsTrigger value="chat" className="rounded-lg flex-1">
            <MessageCircle className="w-4 h-4 mr-2" />Class Chat
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assignments">
          {assignments.length === 0 ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No assignments yet. Create your first one!</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {assignments.map(assign => {
                const subs = submissions.filter(s => s.assignment_id === assign.id);
                return (
                  <Card key={assign.id} className="border-0 shadow-sm">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-bold">{assign.title}</h3>
                          <p className="text-sm text-muted-foreground">{assign.topic_name} • Due: {assign.due_date || "No deadline"}</p>
                        </div>
                        <Badge variant="secondary">{assign.questions?.length || 0} questions</Badge>
                      </div>

                      {subs.length > 0 && (
                        <div className="mt-4 space-y-2">
                          <p className="text-sm font-medium">Submissions ({subs.length})</p>
                          {subs.map(sub => (
                            <StudentSubmission key={sub.id} sub={sub} onFeedback={giveFeedback} />
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="students">
          {(!classroom.student_emails || classroom.student_emails.length === 0) ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No students yet. Share the class code: <strong>{classroom.class_code}</strong></p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {classroom.student_emails.map(email => (
                <Card key={email} className="border-0 shadow-sm">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {email[0].toUpperCase()}
                    </div>
                    <span className="text-sm font-medium flex-1">{email}</span>
                    <button
                      onClick={async () => {
                        const updated = classroom.student_emails.filter(e => e !== email);
                        await base44.entities.Classroom.update(classroom.id, { student_emails: updated });
                        await loadAll();
                        toast.success("Student removed");
                      }}
                      className="text-xs text-destructive hover:underline ml-auto"
                    >Remove</button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="chat">
          <Card className="border-0 shadow-sm">
            <CardContent className="p-0 flex flex-col" style={{ height: "480px" }}>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {chatMessages.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm mt-16">
                    No messages yet. Start the class conversation! 💬
                  </div>
                )}
                {chatMessages.map(msg => {
                  const isMe = msg.sender_email === profile.user_email;
                  const isTeacherMsg = msg.sender_email === classroom.teacher_email;
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                      {!isMe && (
                        <div className="flex items-center gap-1.5 mb-0.5 ml-1">
                          <span className="text-xs text-muted-foreground">{msg.sender_name || msg.sender_email.split("@")[0]}</span>
                          {isTeacherMsg && <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-full font-semibold">Teacher</span>}
                        </div>
                      )}
                      <div className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-sm ${
                        isMe ? "bg-primary text-primary-foreground rounded-br-sm" :
                        isTeacherMsg ? "bg-purple-50 text-purple-900 border border-purple-200 rounded-bl-sm" :
                        "bg-secondary text-foreground rounded-bl-sm"
                      }`}>
                        {msg.message}
                      </div>
                      <span className="text-[10px] text-muted-foreground mt-0.5 mx-1">
                        {new Date(msg.created_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  );
                })}
                <div ref={chatBottomRef} />
              </div>
              {/* Input */}
              <div className="p-4 border-t flex gap-2">
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }}
                  placeholder="Message the class..."
                  className="flex-1 h-10 px-4 rounded-xl border border-input bg-transparent text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  maxLength={500}
                />
                <Button size="icon" className="h-10 w-10 rounded-xl" onClick={sendChatMessage} disabled={!chatInput.trim() || chatSending}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StudentSubmission({ sub, onFeedback }) {
  const [feedback, setFeedback] = useState(sub.teacher_feedback || "");
  const [stars, setStars] = useState(sub.teacher_stars || 0);
  const [open, setOpen] = useState(false);

  return (
    <div className="p-3 bg-secondary rounded-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{sub.student_email}</span>
          <Badge variant="secondary" className="text-xs">
            {sub.score}/{sub.total} correct
          </Badge>
          {sub.teacher_stars > 0 && (
            <div className="flex items-center gap-0.5">
              {[...Array(sub.teacher_stars)].map((_, i) => (
                <Star key={i} className="w-3 h-3 text-amber-400 fill-amber-400" />
              ))}
            </div>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setOpen(!open)}>
          <MessageSquare className="w-4 h-4 mr-1" />Feedback
        </Button>
      </div>
      {open && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(s => (
              <button key={s} onClick={() => setStars(s)}>
                <Star className={`w-5 h-5 ${s <= stars ? "text-amber-400 fill-amber-400" : "text-muted-foreground"}`} />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
              placeholder="Write feedback..."
              className="rounded-xl text-sm"
            />
            <Button size="sm" onClick={() => { onFeedback(sub.id, feedback, stars); setOpen(false); }} className="rounded-xl">
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}