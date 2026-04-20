import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Shield, Save, Plus, Eye, Check, X, Trash2, FolderOpen, Star } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { CourseContentDialog } from "@/components/admin/CourseContentDialog";
import { UsersTab } from "@/components/admin/UsersTab";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({ meta: [{ title: "Admin — Studently" }] }),
});

function AdminPage() {
  const { user, role, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!user || role !== "admin") {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4 text-center">
          <Shield className="h-12 w-12 text-muted-foreground" />
          <h2 className="text-2xl font-bold">Admins only</h2>
          <p className="text-muted-foreground">Sign in with the admin account to access this panel.</p>
          <Button asChild variant="hero"><Link to="/login">Log in</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <section className="border-b border-border/50 bg-surface/30">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-primary shadow-glow">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">Admin panel</h1>
              <p className="text-sm text-muted-foreground">Manage payments, courses, and settings</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8 flex-1">
        <Tabs defaultValue="payments">
          <TabsList className="mb-6 flex-wrap h-auto">
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="courses">Courses</TabsTrigger>
            <TabsTrigger value="users">Buyers</TabsTrigger>
            <TabsTrigger value="settings">UPI settings</TabsTrigger>
          </TabsList>
          <TabsContent value="payments"><PaymentsTab /></TabsContent>
          <TabsContent value="courses"><CoursesTab /></TabsContent>
          <TabsContent value="users"><UsersTab /></TabsContent>
          <TabsContent value="settings"><SettingsTab /></TabsContent>
        </Tabs>
      </section>
      <Footer />
    </div>
  );
}

// =============== PAYMENTS TAB ===============
type PurchaseRow = {
  id: string;
  status: "pending" | "approved" | "rejected";
  amount: number;
  utr_reference: string | null;
  screenshot_path: string | null;
  created_at: string;
  user_id: string;
  courses: { title: string; slug: string } | null;
  profiles: { full_name: string | null; email: string | null } | null;
};

function PaymentsTab() {
  const [rows, setRows] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    let q = supabase
      .from("purchases")
      .select("id,status,amount,utr_reference,screenshot_path,created_at,user_id,courses(title,slug)")
      .order("created_at", { ascending: false });
    if (filter !== "all") q = q.eq("status", filter);
    const { data: purchases } = await q;

    // Fetch profiles separately to avoid join complexity
    const userIds = Array.from(new Set((purchases ?? []).map((p) => p.user_id)));
    const { data: profiles } = userIds.length
      ? await supabase.from("profiles").select("id,full_name,email").in("id", userIds)
      : { data: [] };
    const profileMap = new Map((profiles ?? []).map((p) => [p.id, { full_name: p.full_name, email: p.email }]));

    const merged = (purchases ?? []).map((p) => ({
      ...p,
      profiles: profileMap.get(p.user_id) ?? null,
    })) as PurchaseRow[];

    setRows(merged);
    setLoading(false);
  }

  useEffect(() => { load(); }, [filter]);

  async function review(id: string, status: "approved" | "rejected") {
    const { error } = await supabase
      .from("purchases")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Payment ${status}`);
    load();
  }

  async function viewScreenshot(path: string) {
    const { data, error } = await supabase.storage.from("payment-screenshots").createSignedUrl(path, 120);
    if (error || !data) { toast.error("Could not load screenshot"); return; }
    setPreviewUrl(data.signedUrl);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {(["pending", "approved", "rejected", "all"] as const).map((f) => (
          <Badge
            key={f}
            variant={filter === f ? "default" : "outline"}
            className="cursor-pointer capitalize"
            onClick={() => setFilter(f)}
          >
            {f}
          </Badge>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-border/60 bg-card p-12 text-center text-muted-foreground">
          No {filter} payments.
        </div>
      ) : (
        <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">Student</th>
                  <th className="text-left px-4 py-3">Course</th>
                  <th className="text-left px-4 py-3">Amount</th>
                  <th className="text-left px-4 py-3">UTR</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.profiles?.full_name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">{r.profiles?.email}</div>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate">{r.courses?.title ?? "—"}</td>
                    <td className="px-4 py-3 font-semibold">₹{r.amount}</td>
                    <td className="px-4 py-3 font-mono text-xs">{r.utr_reference ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={
                        r.status === "approved" ? "border-success/50 text-success" :
                        r.status === "rejected" ? "border-destructive/50 text-destructive" :
                        "border-warning/50 text-warning"
                      }>{r.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {r.screenshot_path && (
                          <Button size="icon" variant="ghost" onClick={() => viewScreenshot(r.screenshot_path!)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        )}
                        {r.status === "pending" && (
                          <>
                            <Button size="sm" variant="hero" onClick={() => review(r.id, "approved")}>
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => review(r.id, "rejected")}>
                              <X className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={!!previewUrl} onOpenChange={(o) => !o && setPreviewUrl(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Payment screenshot</DialogTitle></DialogHeader>
          {previewUrl && <img src={previewUrl} alt="Screenshot" className="w-full rounded-lg" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// =============== COURSES TAB ===============
function CoursesTab() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [contentCourse, setContentCourse] = useState<{ id: string; title: string } | null>(null);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from("courses").select("*").order("created_at", { ascending: false });
    setCourses(data ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function deleteCourse(id: string) {
    if (!confirm("Delete this course? This will also remove all lessons and purchases.")) return;
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Course deleted"); load(); }
  }

  async function toggleFeatured(c: any) {
    const { error } = await supabase.from("courses").update({ is_featured: !c.is_featured }).eq("id", c.id);
    if (error) toast.error(error.message);
    else load();
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold">{courses.length} courses</h2>
        <Button variant="hero" size="sm" onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="h-4 w-4" /> New course
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((c) => (
            <div key={c.id} className="rounded-2xl border border-border/60 bg-card overflow-hidden flex flex-col">
              {c.thumbnail_url && <img src={c.thumbnail_url} alt="" className="w-full aspect-video object-cover" />}
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold line-clamp-2">{c.title}</h3>
                  <div className="flex flex-col gap-1 items-end">
                    <Badge variant={c.is_published ? "default" : "outline"} className="flex-shrink-0">{c.is_published ? "Live" : "Draft"}</Badge>
                    {c.is_featured && <Badge variant="outline" className="border-warning/50 text-warning text-[10px]">Featured</Badge>}
                  </div>
                </div>
                <p className="mt-2 text-sm text-gradient-primary font-bold">₹{c.price}</p>
                <div className="mt-auto pt-3 grid grid-cols-2 gap-2">
                  <Button size="sm" variant="hero" className="col-span-2" onClick={() => setContentCourse({ id: c.id, title: c.title })}>
                    <FolderOpen className="h-4 w-4" /> Manage content
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditing(c); setShowForm(true); }}>Edit</Button>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="flex-1" onClick={() => toggleFeatured(c)} title="Toggle featured">
                      <Star className={`h-4 w-4 ${c.is_featured ? "fill-warning text-warning" : ""}`} />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteCourse(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <CourseFormDialog open={showForm} onOpenChange={setShowForm} initial={editing} onSaved={() => { setShowForm(false); load(); }} />
      <CourseContentDialog
        open={!!contentCourse}
        onOpenChange={(o) => !o && setContentCourse(null)}
        courseId={contentCourse?.id ?? null}
        courseTitle={contentCourse?.title ?? ""}
      />
    </div>
  );
}

function CourseFormDialog({ open, onOpenChange, initial, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; initial: any | null; onSaved: () => void;
}) {
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
    setForm(initial ?? {
        title: "", slug: "", description: "", long_description: "",
        price: 499, original_price: 1499, thumbnail_url: "",
        instructor: "", duration: "", level: "Beginner", category: "",
        is_published: true, is_featured: false,
      });
    }
  }, [open, initial]);

  async function save() {
    setSaving(true);
    const payload = {
      title: form.title,
      slug: form.slug || form.title?.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      description: form.description || null,
      long_description: form.long_description || null,
      price: Number(form.price),
      original_price: form.original_price ? Number(form.original_price) : null,
      thumbnail_url: form.thumbnail_url || null,
      instructor: form.instructor || null,
      duration: form.duration || null,
      level: form.level || null,
      category: form.category || null,
      is_published: !!form.is_published,
      is_featured: !!form.is_featured,
    };
    const { error } = initial
      ? await supabase.from("courses").update(payload).eq("id", initial.id)
      : await supabase.from("courses").insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(initial ? "Course updated" : "Course created");
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? "Edit course" : "New course"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Title</Label><Input value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><Label>Slug</Label><Input value={form.slug ?? ""} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto" /></div>
          </div>
          <div><Label>Short description</Label><Input value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><Label>Long description</Label><Textarea rows={4} value={form.long_description ?? ""} onChange={(e) => setForm({ ...form, long_description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Price (₹)</Label><Input type="number" value={form.price ?? ""} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
            <div><Label>Original price (₹)</Label><Input type="number" value={form.original_price ?? ""} onChange={(e) => setForm({ ...form, original_price: e.target.value })} /></div>
          </div>
          <div><Label>Thumbnail URL</Label><Input value={form.thumbnail_url ?? ""} onChange={(e) => setForm({ ...form, thumbnail_url: e.target.value })} /></div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div><Label>Instructor</Label><Input value={form.instructor ?? ""} onChange={(e) => setForm({ ...form, instructor: e.target.value })} /></div>
            <div><Label>Duration</Label><Input value={form.duration ?? ""} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="40 hours" /></div>
            <div><Label>Category</Label><Input value={form.category ?? ""} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
              Published
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              Featured / Popular
            </label>
          </div>
          <Button variant="hero" onClick={save} disabled={saving} className="w-full">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// =============== SETTINGS TAB ===============
function SettingsTab() {
  const [id, setId] = useState<string | null>(null);
  const [upiId, setUpiId] = useState("");
  const [payeeName, setPayeeName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("payment_settings").select("*").limit(1).maybeSingle().then(({ data }) => {
      if (data) { setId(data.id); setUpiId(data.upi_id); setPayeeName(data.payee_name); setInstructions(data.instructions ?? ""); }
      setLoading(false);
    });
  }, []);

  async function save() {
    if (!id) return;
    setSaving(true);
    const { error } = await supabase
      .from("payment_settings")
      .update({ upi_id: upiId, payee_name: payeeName, instructions })
      .eq("id", id);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Settings saved");
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="max-w-xl rounded-2xl border border-border/60 bg-card p-6 space-y-4">
      <div>
        <h2 className="font-bold">UPI payment settings</h2>
        <p className="text-sm text-muted-foreground">Used to generate the QR code for student payments.</p>
      </div>
      <div className="space-y-2"><Label>UPI ID</Label><Input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourname@upi" /></div>
      <div className="space-y-2"><Label>Payee name</Label><Input value={payeeName} onChange={(e) => setPayeeName(e.target.value)} /></div>
      <div className="space-y-2"><Label>Instructions for students</Label><Textarea rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></div>
      <Button variant="hero" onClick={save} disabled={saving}>
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Save
      </Button>
    </div>
  );
}
