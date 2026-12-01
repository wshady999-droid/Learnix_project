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
    <div className="relative flex flex-col items-center justify-center p-8 text-center h-full min-h-[400px] w-full overflow-hidden bg-background">
      
      {/* 1. الخلفية المتوهجة (Ambient Glow) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div 
          className={cn(
            "w-64 h-64 rounded-full blur-[120px] opacity-30 transition-colors duration-700",
            isCompleted ? "bg-emerald-400" : "bg-emerald-600 animate-pulse"
          )} 
        />
      </div>

      {/* 2. الرسم المتحرك (Loader Graphic) */}
      <div className="relative w-56 h-56 flex items-center justify-center mb-8 z-10">
        
        {/* الحلقات الدوارة (Orbiting Rings & Particles) */}
        {!isCompleted && (
          <>
            <div className="absolute inset-0 animate-[spin_6s_linear_infinite]">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
            </div>
            <div className="absolute inset-4 animate-[spin_4s_linear_infinite_reverse]">
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
            </div>
            
            {/* شرارات متناثرة (Floating Sparks) */}
            <div className="absolute top-8 right-8 w-1 h-1 bg-emerald-400 rounded-full animate-ping" />
            <div className="absolute bottom-10 left-8 w-1.5 h-1.5 bg-emerald-300 rounded-full animate-ping delay-300" />
            <div className="absolute top-1/2 left-2 w-0.5 h-3 bg-emerald-400/50 rotate-45 animate-pulse" />
            <div className="absolute bottom-1/4 right-4 w-0.5 h-4 bg-emerald-300/50 -rotate-45 animate-pulse" />
          </>
        )}

        {/* الشكل الرئيسي (Main Core) */}
        <div className="relative flex items-center justify-center w-32 h-32">
          
          {/* التوهج الداخلي */}
          <div 
            className={cn(
              "absolute inset-0 rounded-[2.5rem] blur-2xl opacity-50 transition-all duration-700",
              isCompleted ? "bg-emerald-400" : "bg-emerald-500 animate-pulse"
            )} 
          />

          {/* الحاوية الزجاجية (Glass Container) */}
          <div 
            className={cn(
              "relative z-10 w-28 h-28 rounded-[2rem] flex items-center justify-center transition-all duration-500",
              "bg-gradient-to-br from-emerald-900/40 to-emerald-950/80 border border-emerald-500/30 backdrop-blur-md",
              "shadow-[inset_0_0_20px_rgba(52,211,153,0.2),0_0_30px_rgba(52,211,153,0.3)]",
              isCompleted ? "scale-105" : ""
            )}
          >
            {isCompleted ? (
              // علامة الصح (Checkmark) - كما في الصورة الثانية
              <svg
                className="w-16 h-16 text-emerald-400 drop-shadow-[0_0_15px_rgba(52,211,153,0.8)] animate-in zoom-in duration-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              // شكل التحميل (Waveform / S-Shape) - كما في الصورة الأولى
              <div className="flex flex-col gap-2 items-center justify-center">
                <div className="w-12 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_15px_#34d399] animate-[bounce_1.2s_infinite_100ms]" />
                <div className="w-16 h-2.5 rounded-full bg-emerald-300 shadow-[0_0_15px_#6ee7b7] animate-[bounce_1.2s_infinite_200ms]" />
                <div className="w-10 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_15px_#10b981] animate-[bounce_1.2s_infinite_300ms]" />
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
            isCompleted ? "text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]" : "text-foreground"
          )}
        >
          {isCompleted ? "Completed Successfully" : title}
        </h2>
        
        {description && (
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            {description}
          </p>
        )}

        {/* 4. شريط التقدم (Progress Bar) */}
        {!isCompleted && (
          <div className="w-full max-w-xs mx-auto mt-6 space-y-2">
            <div className="h-1.5 w-full bg-muted/50 rounded-full overflow-hidden border border-emerald-500/20">
              <div
                className="h-full bg-emerald-500 shadow-[0_0_10px_#10b981] transition-all duration-300 ease-out rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="text-[11px] text-emerald-500 font-mono text-right pr-1 font-semibold">
              {progress}%
            </div>
          </div>
        )}
      </div>
    </div>
  );
}