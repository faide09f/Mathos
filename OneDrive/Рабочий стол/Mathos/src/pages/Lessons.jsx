import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, BookOpen, FileText, Upload, Loader2, Trash2, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { CATEGORIES, getAllTopics } from "@/lib/topicsData";

export default function Lessons() {
  const { profile } = useOutletContext();
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ title: "", content: "", topic_id: "", lesson_type: "written", file_url: "", file_name: "" });
  const allTopics = getAllTopics();

  useEffect(() => { load(); }, [profile]);

  const load = async () => {
    const data = await base44.entities.Lesson.filter({ teacher_email: profile.user_email }, "-created_date", 50);
    setLessons(data);
    setLoading(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setForm(f => ({ ...f, file_url, file_name: file.name, lesson_type: f.content ? "both" : "file" }));
    setUploading(false);
    toast.success("File uploaded!");
  };

  const createLesson = async () => {
    if (!form.title) return;
    setCreating(true);
    const topic = allTopics.find(t => t.id === form.topic_id);
    await base44.entities.Lesson.create({
      teacher_email: profile.user_email,
      title: form.title,
      content: form.content,
      topic_id: form.topic_id,
      topic_name: topic?.name || "",
      file_url: form.file_url,
      file_name: form.file_name,
      lesson_type: form.file_url && form.content ? "both" : form.file_url ? "file" : "written",
    });
    setForm({ title: "", content: "", topic_id: "", lesson_type: "written", file_url: "", file_name: "" });
    setDialogOpen(false);
    setCreating(false);
    await load();
    toast.success("Lesson created!");
  };

  const deleteLesson = async (id) => {
    await base44.entities.Lesson.delete(id);
    setLessons(prev => prev.filter(l => l.id !== id));
    toast.success("Lesson deleted");
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">My Lessons</h1>
              <p className="text-sm text-muted-foreground">Create and upload extra lesson materials</p>
            </div>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl"><Plus className="w-4 h-4 mr-2" />New Lesson</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Create Lesson</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Label>Title *</Label>
                  <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g., Introduction to Quadratics" className="rounded-xl mt-1" />
                </div>
                <div>
                  <Label>Topic (optional)</Label>
                  <Select value={form.topic_id} onValueChange={v => setForm(f => ({ ...f, topic_id: v }))}>
                    <SelectTrigger className="rounded-xl mt-1"><SelectValue placeholder="Select topic" /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(cat => (
                        cat.topics.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Written Content</Label>
                  <Textarea
                    value={form.content}
                    onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                    placeholder="Write your lesson content, notes, problems, or explanations here..."
                    className="rounded-xl mt-1 min-h-[120px]"
                  />
                </div>
                <div>
                  <Label>Upload File (PDF, image, doc...)</Label>
                  <div className="mt-1">
                    {form.file_url ? (
                      <div className="flex items-center gap-2 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                        <FileText className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span className="text-sm text-emerald-700 truncate flex-1">{form.file_name}</span>
                        <button onClick={() => setForm(f => ({ ...f, file_url: "", file_name: "" }))} className="text-xs text-destructive hover:underline">Remove</button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary hover:bg-primary/5 transition-all">
                        {uploading ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /> : <Upload className="w-5 h-5 text-muted-foreground" />}
                        <span className="text-sm text-muted-foreground">{uploading ? "Uploading..." : "Click to upload file"}</span>
                        <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                      </label>
                    )}
                  </div>
                </div>
                <Button onClick={createLesson} disabled={!form.title || creating || uploading} className="w-full rounded-xl">
                  {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {creating ? "Creating..." : "Create Lesson"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-24 bg-secondary animate-pulse rounded-xl" />)}</div>
        ) : lessons.length === 0 ? (
          <Card className="border-0 shadow-sm">
            <CardContent className="p-12 text-center">
              <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="font-semibold text-muted-foreground">No lessons yet</p>
              <p className="text-sm text-muted-foreground mt-1">Create your first lesson to share with students</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {lessons.map((lesson, i) => (
              <motion.div key={lesson.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Card className="border-0 shadow-sm hover:shadow-md transition-all">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-sm leading-tight">{lesson.title}</h3>
                      <button onClick={() => deleteLesson(lesson.id)} className="text-muted-foreground hover:text-destructive flex-shrink-0 mt-0.5">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {lesson.topic_name && <Badge variant="secondary" className="text-xs mb-2">{lesson.topic_name}</Badge>}
                    {lesson.content && (
                      <p className="text-xs text-muted-foreground line-clamp-3 mb-2">{lesson.content}</p>
                    )}
                    {lesson.file_url && (
                      <a href={lesson.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
                        <FileText className="w-3.5 h-3.5" />
                        {lesson.file_name || "View File"}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <div className="flex gap-1 mt-2">
                      {lesson.content && <Badge variant="outline" className="text-xs">Written</Badge>}
                      {lesson.file_url && <Badge variant="outline" className="text-xs">File</Badge>}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}