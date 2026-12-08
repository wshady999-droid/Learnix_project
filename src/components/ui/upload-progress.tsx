"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface UploadProgressProps {
  progress?: number;
  isCompleted: boolean;
  title?: string;
  description?: string;
}

export function UploadProgress({
  progress = 0,
  isCompleted,
  title = "Processing...",
  description,
}: UploadProgressProps) {
  return (
    <div className="relative flex h-full min-h-[400px] w-full flex-col items-center justify-center overflow-hidden bg-background p-8 text-center">
      {/* 1. الخلفية المتوهجة (Ambient Glow) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={cn(
            "h-64 w-64 rounded-full opacity-30 blur-[120px] transition-colors duration-700",
            isCompleted ? "bg-emerald-400" : "animate-pulse bg-emerald-600",
          )}
        />
      </div>

      {/* 2. الرسم المتحرك (Loader Graphic) */}
      <div className="relative z-10 mb-8 flex h-56 w-56 items-center justify-center">
        {/* الحلقات الدوارة (Orbiting Rings & Particles) */}
        {!isCompleted && (
          <>
            <div className="absolute inset-0 animate-[spin_6s_linear_infinite]">
              <div className="absolute top-0 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
            </div>
            <div className="absolute inset-4 animate-[spin_4s_linear_infinite_reverse]">
              <div className="absolute bottom-0 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
            </div>

            {/* شرارات متناثرة (Floating Sparks) */}
            <div className="absolute top-8 right-8 h-1 w-1 animate-ping rounded-full bg-emerald-400" />
            <div className="absolute bottom-10 left-8 h-1.5 w-1.5 animate-ping rounded-full bg-emerald-300 delay-300" />
            <div className="absolute top-1/2 left-2 h-3 w-0.5 rotate-45 animate-pulse bg-emerald-400/50" />
            <div className="absolute right-4 bottom-1/4 h-4 w-0.5 -rotate-45 animate-pulse bg-emerald-300/50" />
          </>
        )}

        {/* الشكل الرئيسي (Main Core) */}
        <div className="relative flex h-32 w-32 items-center justify-center">
          {/* التوهج الداخلي */}
          <div
            className={cn(
              "absolute inset-0 rounded-[2.5rem] opacity-50 blur-2xl transition-all duration-700",
              isCompleted ? "bg-emerald-400" : "animate-pulse bg-emerald-500",
            )}
          />

          {/* الحاوية الزجاجية (Glass Container) */}
          <div
            className={cn(
              "relative z-10 flex h-28 w-28 items-center justify-center rounded-[2rem] transition-all duration-500",
              "border border-emerald-500/30 bg-gradient-to-br from-emerald-900/40 to-emerald-950/80 backdrop-blur-md",
              "shadow-[inset_0_0_20px_rgba(52,211,153,0.2),0_0_30px_rgba(52,211,153,0.3)]",
              isCompleted ? "scale-105" : "",
            )}
          >
            {isCompleted ? (
              // علامة الصح (Checkmark) - كما في الصورة الثانية
              <svg
                className="h-16 w-16 animate-in text-emerald-400 drop-shadow-[0_0_15px_rgba(52,211,153,0.8)] duration-500 zoom-in"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              // شكل التحميل (Waveform / S-Shape) - كما في الصورة الأولى
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="h-2.5 w-12 animate-[bounce_1.2s_infinite_100ms] rounded-full bg-emerald-400 shadow-[0_0_15px_#34d399]" />
                <div className="h-2.5 w-16 animate-[bounce_1.2s_infinite_200ms] rounded-full bg-emerald-300 shadow-[0_0_15px_#6ee7b7]" />
                <div className="h-2.5 w-10 animate-[bounce_1.2s_infinite_300ms] rounded-full bg-emerald-500 shadow-[0_0_15px_#10b981]" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. النصوص (Text) */}
      <div className="relative z-10 space-y-3">
        <h2
          className={cn(
            "text-xl font-bold tracking-widest uppercase transition-colors duration-500",
            isCompleted
              ? "text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]"
              : "text-foreground",
          )}
        >
          {isCompleted ? "Completed Successfully" : title}
        </h2>

        {description && (
          <p className="mx-auto max-w-xs text-sm text-muted-foreground">{description}</p>
        )}

        {/* 4. شريط التقدم (Progress Bar) */}
        {!isCompleted && (
          <div className="mx-auto mt-6 w-full max-w-xs space-y-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full border border-emerald-500/20 bg-muted/50">
              <div
                className="h-full rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981] transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="pr-1 text-right font-mono text-[11px] font-semibold text-emerald-500">
              {progress}%
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
