import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Upload, ArrowUp, ArrowDown, FileDown, Video, FileText } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  duration: string | null;
  position: number;
  is_preview: boolean;
};

type Material = {
  id: string;
  title: string;
  file_path: string;
  file_size: number | null;
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseId: string | null;
  courseTitle: string;
}

export function CourseContentDialog({ open, onOpenChange, courseId, courseTitle }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Course content — {courseTitle}</DialogTitle>
        </DialogHeader>
        {courseId ? (
          <Tabs defaultValue="lessons">
            <TabsList className="mb-4">
              <TabsTrigger value="lessons"><Video className="h-4 w-4 mr-1.5" /> Video lessons</TabsTrigger>
              <TabsTrigger value="materials"><FileText className="h-4 w-4 mr-1.5" /> Files (RAR/ZIP/PDF)</TabsTrigger>
            </TabsList>
            <TabsContent value="lessons"><LessonsManager courseId={courseId} /></TabsContent>
            <TabsContent value="materials"><MaterialsManager courseId={courseId} /></TabsContent>
          </Tabs>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

// ============== LESSONS ==============
function LessonsManager({ courseId }: { courseId: string }) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: "", video_url: "", description: "", duration: "", is_preview: false });

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("lessons")
      .select("id,title,description,video_url,duration,position,is_preview")
      .eq("course_id", courseId)
      .order("position");
    setLessons((data ?? []) as Lesson[]);
    setLoading(false);
  }
  useEffect(() => { load(); }, [courseId]);

  async function addLesson() {
    if (!form.title || !form.video_url) { toast.error("Title and video URL required"); return; }
    setAdding(true);
    const nextPos = (lessons[lessons.length - 1]?.position ?? 0) + 1;
    const { error } = await supabase.from("lessons").insert({
      course_id: courseId,
      title: form.title,
      video_url: form.video_url,
      description: form.description || null,
      duration: form.duration || null,
      is_preview: form.is_preview,
      position: nextPos,
    });
    setAdding(false);
    if (error) { toast.error(error.message); return; }
    setForm({ title: "", video_url: "", description: "", duration: "", is_preview: false });
    toast.success("Lesson added");
    load();
  }

  async function removeLesson(id: string) {
    if (!confirm("Delete this lesson?")) return;
    const { error } = await supabase.from("lessons").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Deleted"); load(); }
  }

  async function move(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= lessons.length) return;
    const a = lessons[idx], b = lessons[target];
    await Promise.all([
      supabase.from("lessons").update({ position: b.position }).eq("id", a.id),
      supabase.from("lessons").update({ position: a.position }).eq("id", b.id),
    ]);
    load();
  }

  async function togglePreview(l: Lesson) {
    await supabase.from("lessons").update({ is_preview: !l.is_preview }).eq("id", l.id);
    load();
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border/60 bg-surface/30 p-4 space-y-3">
        <h3 className="font-semibold text-sm">Add new lesson</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Introduction to React" /></div>
          <div><Label>Duration</Label><Input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="12 min" /></div>
        </div>
        <div>
          <Label>Video embed URL</Label>
          <Input value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} placeholder="https://www.youtube.com/embed/VIDEO_ID" />
          <p className="text-xs text-muted-foreground mt-1">Use embed URLs (YouTube /embed/, Vimeo /video/, etc.)</p>
        </div>
        <div><Label>Description (optional)</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_preview} onChange={(e) => setForm({ ...form, is_preview: e.target.checked })} />
          Free preview (visible without purchase)
        </label>
        <Button variant="hero" size="sm" onClick={addLesson} disabled={adding}>
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add lesson
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      ) : lessons.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">No lessons yet.</p>
      ) : (
        <div className="space-y-2">
          {lessons.map((l, i) => (
            <div key={l.id} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-3">
              <span className="text-xs font-mono text-muted-foreground w-6">{String(i + 1).padStart(2, "0")}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate flex items-center gap-2">
                  {l.title}
                  {l.is_preview && <Badge variant="outline" className="text-[10px]">Preview</Badge>}
                </div>
                <div className="text-xs text-muted-foreground truncate font-mono">{l.video_url}</div>
              </div>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" onClick={() => move(i, 1)} disabled={i === lessons.length - 1}><ArrowDown className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" onClick={() => togglePreview(l)} title="Toggle preview">
                  <Badge variant={l.is_preview ? "default" : "outline"} className="text-[10px] px-1.5 py-0">P</Badge>
                </Button>
                <Button size="icon" variant="ghost" onClick={() => removeLesson(l.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============== MATERIALS ==============
function MaterialsManager({ courseId }: { courseId: string }) {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("materials")
      .select("id,title,file_path,file_size")
      .eq("course_id", courseId)
      .order("created_at");
    setMaterials((data ?? []) as Material[]);
    setLoading(false);
  }
  useEffect(() => { load(); }, [courseId]);

  async function upload() {
    if (!file || !title) { toast.error("Title and file required"); return; }
    setUploading(true);
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${courseId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage
        .from("course-materials")
        .upload(path, file, { contentType: file.type || "application/octet-stream" });
      if (upErr) throw upErr;
      const { error: insErr } = await supabase.from("materials").insert({
        course_id: courseId,
        title,
        file_path: path,
        file_size: file.size,
      });
      if (insErr) throw insErr;
      toast.success("File uploaded");
      setTitle(""); setFile(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function remove(m: Material) {
    if (!confirm("Delete this file?")) return;
    await supabase.storage.from("course-materials").remove([m.file_path]);
    const { error } = await supabase.from("materials").delete().eq("id", m.id);
    if (error) toast.error(error.message);
    else { toast.success("Deleted"); load(); }
  }

  async function preview(m: Material) {
    const { data } = await supabase.storage.from("course-materials").createSignedUrl(m.file_path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border/60 bg-surface/30 p-4 space-y-3">
        <h3 className="font-semibold text-sm">Upload new file (RAR, ZIP, PDF, notes…)</h3>
        <div><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Week 1 Notes" /></div>
        <div>
          <Label>File</Label>
          <label className="mt-1 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-surface/50 p-6 cursor-pointer hover:border-primary/50">
            <Upload className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm font-medium">{file ? file.name : "Click to choose"}</span>
            <span className="text-xs text-muted-foreground">RAR, ZIP, PDF, DOC up to 50MB</span>
            <input
              type="file"
              className="hidden"
              accept=".zip,.rar,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,application/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <Button variant="hero" size="sm" onClick={upload} disabled={uploading || !file || !title}>
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      ) : materials.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">No files yet.</p>
      ) : (
        <div className="space-y-2">
          {materials.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-3">
              <FileDown className="h-4 w-4 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{m.title}</div>
                <div className="text-xs text-muted-foreground truncate font-mono">
                  {m.file_path.split("/").pop()} · {m.file_size ? `${(m.file_size / 1024 / 1024).toFixed(2)} MB` : "—"}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => preview(m)}>Preview</Button>
              <Button size="icon" variant="ghost" onClick={() => remove(m)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
