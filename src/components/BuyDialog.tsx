import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, Upload, Copy, Check, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";

interface BuyDialogProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseId: string;
  courseTitle: string;
  amount: number;
  onSubmitted: () => void;
}

export function BuyDialog({ open, onOpenChange, courseId, courseTitle, amount, onSubmitted }: BuyDialogProps) {
  const { user } = useAuth();
  const [upiId, setUpiId] = useState("yourname@upi");
  const [payeeName, setPayeeName] = useState("Course Platform");
  const [instructions, setInstructions] = useState("");
  const [step, setStep] = useState<"pay" | "upload">("pay");
  const [file, setFile] = useState<File | null>(null);
  const [utr, setUtr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      supabase
        .from("payment_settings")
        .select("upi_id,payee_name,instructions")
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          if (data) {
            setUpiId(data.upi_id);
            setPayeeName(data.payee_name);
            setInstructions(data.instructions ?? "");
          }
        });
      setStep("pay");
      setFile(null);
      setUtr("");
    }
  }, [open]);

  // Build a valid UPI deep-link URL
  const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(courseTitle.slice(0, 80))}`;

  function copyUpi() {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    toast.success("UPI ID copied");
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleSubmit() {
    if (!user) return;
    if (!file) {
      toast.error("Please upload your payment screenshot");
      return;
    }
    setSubmitting(true);
    try {
      const ext = file.name.split(".").pop() ?? "png";
      const path = `${user.id}/${courseId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("payment-screenshots")
        .upload(path, file, { contentType: file.type });
      if (upErr) throw upErr;

      const { error: insErr } = await supabase.from("purchases").insert({
        user_id: user.id,
        course_id: courseId,
        amount,
        screenshot_path: path,
        utr_reference: utr || null,
        status: "pending",
      });
      if (insErr) throw insErr;

      toast.success("Payment submitted! We'll review and unlock access shortly.");
      onSubmitted();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{step === "pay" ? "Pay via UPI" : "Upload payment proof"}</DialogTitle>
          <DialogDescription>
            {step === "pay" ? "Scan the QR with any UPI app, then continue." : "We'll verify and unlock your course within minutes."}
          </DialogDescription>
        </DialogHeader>

        {step === "pay" ? (
          <div className="space-y-5">
            <div className="flex justify-center">
              <div className="rounded-2xl bg-white p-4 shadow-glow">
                <QRCodeSVG value={upiUrl} size={200} level="M" />
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-surface/50 p-4 space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Payee</span>
                <span className="font-medium">{payeeName}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">UPI ID</span>
                <button onClick={copyUpi} className="font-mono font-medium flex items-center gap-1.5 hover:text-primary">
                  {upiId} {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="flex justify-between items-center text-sm pt-3 border-t border-border/50">
                <span className="text-muted-foreground">Amount</span>
                <span className="text-xl font-bold text-gradient-primary">₹{amount}</span>
              </div>
            </div>

            {instructions && (
              <div className="flex gap-2 text-xs text-muted-foreground rounded-lg bg-warning/10 border border-warning/30 p-3">
                <AlertCircle className="h-4 w-4 text-warning flex-shrink-0 mt-0.5" />
                <span>{instructions}</span>
              </div>
            )}

            <Button variant="hero" size="lg" className="w-full" onClick={() => setStep("upload")}>
              I've paid — upload screenshot
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="screenshot">Payment screenshot</Label>
              <label
                htmlFor="screenshot"
                className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface/50 p-8 cursor-pointer hover:border-primary/50 transition-colors"
              >
                <Upload className="h-8 w-8 text-muted-foreground" />
                {file ? (
                  <span className="text-sm font-medium text-foreground">{file.name}</span>
                ) : (
                  <>
                    <span className="text-sm font-medium">Click to upload</span>
                    <span className="text-xs text-muted-foreground">PNG, JPG up to 5MB</span>
                  </>
                )}
                <input
                  id="screenshot"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="space-y-2">
              <Label htmlFor="utr">UTR / Transaction ID (optional)</Label>
              <Input id="utr" value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="e.g. 412345678901" />
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setStep("pay")} disabled={submitting}>Back</Button>
              <Button variant="hero" className="flex-1" onClick={handleSubmit} disabled={submitting || !file}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit for approval
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
