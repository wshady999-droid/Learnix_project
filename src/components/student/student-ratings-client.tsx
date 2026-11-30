"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, ShieldCheck, Star } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea, fieldBase } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getStudentDictionary } from "@/i18n/student-dictionaries";
import { cn } from "@/lib/utils";
import {
  studentSaveCourseReviewAction,
  studentSaveTeacherReviewAction,
} from "@/services/student/actions";
import type { StudentPerformanceAndGrowthData } from "@/services/student/queries";

interface StudentRatingsClientProps {
  data: StudentPerformanceAndGrowthData;
}

const DARK_GLASS_CARD =
  "border-border bg-card text-foreground backdrop-blur-xl shadow-[0_10px_34px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)] dark:border-border dark:bg-card";

const DARK_GLASS_FIELD =
  "border-border bg-muted/60 text-foreground backdrop-blur-md";

export function StudentRatingsClient({ data }: StudentRatingsClientProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const t = getStudentDictionary(locale);
  const [isPending, startTransition] = useTransition();

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    data.enrolledCourses[0]?.id ?? "",
  );
  const activeCourse = data.enrolledCourses.find(
    (c) => c.id === selectedCourseId,
  );

  const existingCourseReview = data.courseReviews.find(
    (r) => r.course_id === selectedCourseId,
  );
  const existingTeacherReview = data.teacherReviews.find(
    (r) => r.course_id === selectedCourseId,
  );

  const [courseStars, setCourseStars] = useState<number>(
    existingCourseReview?.rating ?? 5,
  );
  const [courseComment, setCourseComment] = useState<string>(
    existingCourseReview?.comment ?? "",
  );
  const [courseSuggestions, setCourseSuggestions] = useState<string>(
    existingCourseReview?.improvement_suggestions ?? "",
  );

  const [teacherStars, setTeacherStars] = useState<number>(
    existingTeacherReview?.rating ?? 5,
  );
  const [teacherComment, setTeacherComment] = useState<string>(
    existingTeacherReview?.comment ?? "",
  );
  const [teacherSuggestions, setTeacherSuggestions] = useState<string>(
    existingTeacherReview?.improvement_suggestions ?? "",
  );

  function handleCourseSelect(nextCourseId: string) {
    setSelectedCourseId(nextCourseId);
    const cRev = data.courseReviews.find((r) => r.course_id === nextCourseId);
    const tRev = data.teacherReviews.find((r) => r.course_id === nextCourseId);
    setCourseStars(cRev?.rating ?? 5);
    setCourseComment(cRev?.comment ?? "");
    setCourseSuggestions(cRev?.improvement_suggestions ?? "");
    setTeacherStars(tRev?.rating ?? 5);
    setTeacherComment(tRev?.comment ?? "");
    setTeacherSuggestions(tRev?.improvement_suggestions ?? "");
  }

  function handleSubmitCombinedRatings() {
    if (!selectedCourseId || !activeCourse) return;
    startTransition(async () => {
      // Submit both ratings through one combined interface. They are stored
      // separately in course_reviews and teacher_reviews respectively.
      const [courseRes, teacherRes] = await Promise.all([
        studentSaveCourseReviewAction({
          courseId: selectedCourseId,
          rating: courseStars,
          comment: courseComment,
          improvementSuggestions: courseSuggestions,
        }),
        studentSaveTeacherReviewAction({
          courseId: selectedCourseId,
          teacherId: activeCourse.teacher_id,
          rating: teacherStars,
          comment: teacherComment,
          improvementSuggestions: teacherSuggestions,
        }),
      ]);
      if (!courseRes.ok) {
        toast.error(courseRes.error);
        return;
      }
      if (!teacherRes.ok) {
        toast.error(teacherRes.error);
        return;
      }
      toast.success(t.ratings.courseReviewSavedToast);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t.ratings.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.ratings.subtitle}
        </p>
      </div>

      <Card className={DARK_GLASS_CARD}>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs">
          <div className="flex items-center gap-3">
            <ShieldCheck className="size-4 shrink-0 text-[#C99A22]" />
            <p className="text-foreground">{t.ratings.policyNotice}</p>
          </div>
          {data.enrolledCourses.length > 0 && (
            <select
              className={cn(fieldBase, "h-9 w-72", DARK_GLASS_FIELD)}
              value={selectedCourseId}
              onChange={(e) => handleCourseSelect(e.target.value)}
            >
              {data.enrolledCourses.map((c) => (
                <option key={c.id} value={c.id} className="bg-popover text-foreground">
                  {c.title} ({c.progressPercent}%)
                </option>
              ))}
            </select>
          )}
        </CardContent>
      </Card>

      {data.enrolledCourses.length === 0 ? (
        <EmptyState
          icon={Star}
          title={t.common.noRecordsTitle}
          description="Enroll in a course to rate the curriculum and instructor."
        />
      ) : (
        <Card className={DARK_GLASS_CARD}>
          <CardHeader className="border-b border-border">
            <CardTitle className="text-base">
              {activeCourse?.title ?? "Course"}
            </CardTitle>
            <CardDescription>
              Instructor:{" "}
              <strong>{activeCourse?.teacherName ?? "Instructor"}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 pt-4 md:grid-cols-2">
          {/* Course Rating Form */}
          <Card className={DARK_GLASS_CARD}>
            <CardHeader className="border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  {activeCourse?.title ?? "Course"}
                </CardTitle>
                {existingCourseReview && (
                  <Badge variant="gold">Submitted (Editable)</Badge>
                )}
              </div>
              <CardDescription>
                Instructor: <strong>{activeCourse?.teacherName ?? "Instructor"}</strong> •{" "}
                {t.ratings.courseRatingStarsLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Button
                    key={star}
                    type="button"
                    size="sm"
                    variant={courseStars >= star ? "gold" : "outline"}
                    className={
                      courseStars >= star
                        ? ""
                        : "border-border bg-muted/60 hover:bg-card"
                    }
                    onClick={() => setCourseStars(star)}
                  >
                    ★ {star}
                  </Button>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label>{t.ratings.courseCommentLabel}</Label>
                <Textarea
                  rows={3}
                  value={courseComment}
                  onChange={(e) => setCourseComment(e.target.value)}
                  placeholder="Share your feedback on the lessons, materials, and clarity..."
                  className={DARK_GLASS_FIELD}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Optional Improvement Suggestions</Label>
                <Textarea
                  rows={2}
                  value={courseSuggestions}
                  onChange={(e) => setCourseSuggestions(e.target.value)}
                  placeholder="Optional suggestions to help improve course content..."
                  className={DARK_GLASS_FIELD}
                />
              </div>
            </CardContent>
          </Card>

          {/* Teacher Rating Form */}
          <Card className={DARK_GLASS_CARD}>
            <CardHeader className="border-b border-border">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">
                  {activeCourse ? (
                    <Link
                      href={`/teachers/${activeCourse.teacher_id}`}
                      className="inline-flex items-center gap-1.5 hover:text-gold-foreground hover:underline"
                    >
                      <span>{activeCourse.teacherName}</span>
                      <ExternalLink className="size-3.5" />
                    </Link>
                  ) : (
                    "Instructor"
                  )}
                </CardTitle>
                {existingTeacherReview && (
                  <Badge variant="gold">Submitted (Editable)</Badge>
                )}
              </div>
              <CardDescription>
                Course: <strong>{activeCourse?.title ?? "Course"}</strong> •{" "}
                {t.ratings.teacherRatingStarsLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Button
                    key={star}
                    type="button"
                    size="sm"
                    variant={teacherStars >= star ? "gold" : "outline"}
                    className={
                      teacherStars >= star
                        ? ""
                        : "border-border bg-muted/60 hover:bg-card"
                    }
                    onClick={() => setTeacherStars(star)}
                  >
                    ★ {star}
                  </Button>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label>{t.ratings.teacherCommentLabel}</Label>
                <Textarea
                  rows={3}
                  value={teacherComment}
                  onChange={(e) => setTeacherComment(e.target.value)}
                  placeholder="Share your feedback on the instructor's teaching style and support..."
                  className={DARK_GLASS_FIELD}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Optional Improvement Suggestions</Label>
                <Textarea
                  rows={2}
                  value={teacherSuggestions}
                  onChange={(e) => setTeacherSuggestions(e.target.value)}
                  placeholder="Optional constructive feedback for the instructor..."
                  className={DARK_GLASS_FIELD}
                />
              </div>
            </CardContent>
          </Card>
          </CardContent>
          <div className="flex justify-end border-t border-border pt-4">
            <Button
              variant="gold"
              disabled={isPending}
              onClick={handleSubmitCombinedRatings}
            >
              <Star className="size-4" />
              <span>Submit Ratings</span>
            </Button>
          </div>
        </Card>
      )}

      {/* My Submitted Reviews History */}
      <Card className={DARK_GLASS_CARD}>
        <CardHeader className="border-b border-border">
          <CardTitle className="text-base">
            {t.ratings.mySubmittedReviewsTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 pt-4 text-xs">
          {data.courseReviews.length === 0 &&
          data.teacherReviews.length === 0 ? (
            <p className="text-muted-foreground">
              You have not submitted any ratings yet.
            </p>
          ) : (
            <>
              {data.courseReviews.map((rev) => {
                const course = data.enrolledCourses.find(
                  (c) => c.id === rev.course_id,
                );
                return (
                  <div
                    key={rev.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3",
                      DARK_GLASS_FIELD,
                    )}
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        Course: {course?.title ?? "Enrolled Course"} • Instructor:{" "}
                        {course?.teacherName ?? "Instructor"}
                      </p>
                      <p className="text-muted-foreground">
                        {rev.comment || "No written comment"}
                      </p>
                      {rev.improvement_suggestions && (
                        <p className="mt-0.5 text-[11px] text-[#C99A22]">
                          Suggestion: {rev.improvement_suggestions}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {rev.moderation_status === "hidden" && (
                        <Badge variant="destructive">Moderated</Badge>
                      )}
                      <Badge variant="gold">{"★".repeat(rev.rating)}</Badge>
                    </div>
                  </div>
                );
              })}

              {data.teacherReviews.map((rev) => {
                const course = data.enrolledCourses.find(
                  (c) => c.id === rev.course_id,
                );
                return (
                  <div
                    key={rev.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3",
                      DARK_GLASS_FIELD,
                    )}
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        Instructor: {course?.teacherName ?? "Instructor"} • Course:{" "}
                        {course?.title ?? "Enrolled Course"}
                      </p>
                      <p className="text-muted-foreground">
                        {rev.comment || "No written comment"}
                      </p>
                    </div>
                    <Badge variant="gold">{"★".repeat(rev.rating)}</Badge>
                  </div>
                );
              })}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}