import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Plus, Mail } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

type User = {
  id: string;
  email: string | null;
  full_name: string | null;
  created_at: string;
  isAdmin: boolean;
  approvedCount: number;
  pendingCount: number;
};

type Course = { id: string; title: string; price: number };

export function UsersTab() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [grantUser, setGrantUser] = useState<User | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);

  async function load() {
    setLoading(true);
    const [{ data: profiles }, { data: roles }, { data: purchases }] = await Promise.all([
      supabase.from("profiles").select("id,email,full_name,created_at").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id,role"),
      supabase.from("purchases").select("user_id,status"),
    ]);
    const adminSet = new Set((roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id));
    const counts = new Map<string, { approved: number; pending: number }>();
    (purchases ?? []).forEach((p) => {
      const c = counts.get(p.user_id) ?? { approved: 0, pending: 0 };
      if (p.status === "approved") c.approved++;
      else if (p.status === "pending") c.pending++;
      counts.set(p.user_id, c);
    });
    setUsers(
      (profiles ?? []).map((p) => ({
        id: p.id,
        email: p.email,
        full_name: p.full_name,
        created_at: p.created_at,
        isAdmin: adminSet.has(p.id),
        approvedCount: counts.get(p.id)?.approved ?? 0,
        pendingCount: counts.get(p.id)?.pending ?? 0,
      })),
    );
    setLoading(false);
  }

  useEffect(() => {
    load();
    supabase.from("courses").select("id,title,price").order("title").then(({ data }) => setCourses((data ?? []) as Course[]));
  }, []);

  const filtered = useMemo(() => {
    if (!q) return users;
    const t = q.toLowerCase();
    return users.filter((u) => u.email?.toLowerCase().includes(t) || u.full_name?.toLowerCase().includes(t));
  }, [users, q]);

  return (
    <div>
      <div className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : (
        <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">User</th>
                  <th className="text-left px-4 py-3">Role</th>
                  <th className="text-left px-4 py-3">Courses</th>
                  <th className="text-left px-4 py-3">Joined</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{u.full_name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" /> {u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      {u.isAdmin
                        ? <Badge className="bg-primary text-primary-foreground">Admin</Badge>
                        : <Badge variant="outline">Student</Badge>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="text-success font-semibold">{u.approvedCount} unlocked</span>
                      {u.pendingCount > 0 && <span className="ml-2 text-warning">{u.pendingCount} pending</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setGrantUser(u)}>
                        <Plus className="h-3.5 w-3.5" /> Grant access
                      </Button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">No users found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <GrantDialog
        user={grantUser}
        courses={courses}
        onClose={() => setGrantUser(null)}
        onGranted={() => { setGrantUser(null); load(); }}
      />
    </div>
  );
}

function GrantDialog({ user, courses, onClose, onGranted }: { user: User | null; courses: Course[]; onClose: () => void; onGranted: () => void }) {
  const [courseId, setCourseId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { setCourseId(""); }, [user]);

  async function grant() {
    if (!user || !courseId) return;
    setSaving(true);
    const course = courses.find((c) => c.id === courseId);
    const { error } = await supabase.from("purchases").insert({
      user_id: user.id,
      course_id: courseId,
      amount: course?.price ?? 0,
      status: "approved",
      reviewed_at: new Date().toISOString(),
      notes: "Manually granted by admin",
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Access granted");
    onGranted();
  }

  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Grant access</DialogTitle>
        </DialogHeader>
        {user && (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">Granting course access to <span className="font-medium text-foreground">{user.email}</span></div>
            <div className="space-y-2">
              <Label>Course</Label>
              <Select value={courseId} onValueChange={setCourseId}>
                <SelectTrigger><SelectValue placeholder="Select a course…" /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.title} — ₹{c.price}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button variant="hero" className="w-full" onClick={grant} disabled={!courseId || saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Grant access
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
