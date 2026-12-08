"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/components/i18n/locale-provider";

export function MeetingForm({ courseId }: { courseId: string }) {
  const { t } = useLocale();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const validate = () => {
    if (!title.trim()) return t.meetings.titleLabel + " is required";
    if (!start || !end)
      return t.meetings.startLabel + " and " + t.meetings.endLabel + " are required";
    if (new Date(start) >= new Date(end))
      return t.meetings.endLabel + " must be after " + t.meetings.startLabel;
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      setStatus("error");
      return;
    }
    setError(null);
    setStatus("loading");
    await new Promise((r) => setTimeout(r, 500));
    setStatus("success");
  };

  return (
    <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
      <h2 className="text-lg font-semibold">{t.meetings.formTitle}</h2>
      <div className="space-y-2">
        <Label htmlFor="title">{t.meetings.titleLabel}</Label>
        <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">{t.meetings.descriptionLabel}</Label>
        <textarea
          id="description"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="start">{t.meetings.startLabel}</Label>
          <Input
            id="start"
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="end">{t.meetings.endLabel}</Label>
          <Input
            id="end"
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </div>
      </div>
      <input type="hidden" name="courseId" value={courseId} />
      {status === "loading" && <p className="text-sm text-muted-foreground">{t.common.loading}</p>}
      {status === "success" && (
        <p className="text-sm text-green-600">{t.meetings.persistencePending}</p>
      )}
      {status === "error" && error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="button" disabled={status === "loading"} onClick={handleSubmit}>
        {t.meetings.saveDraft}
      </Button>
    </form>
  );
}
