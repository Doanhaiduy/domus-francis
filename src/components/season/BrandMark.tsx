"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { SEASON_ICON_THEME } from "@/lib/seasons/icons";
import { useSeason } from "./SeasonProvider";
import { SeasonLogoOrnament } from "./SeasonDecor";

const SIZE_CLASSES = {
  sm: "w-7 h-7 rounded-lg text-sm shadow-xs",
  md: "w-9 h-9 rounded-xl text-xl shadow-md",
  lg: "w-16 h-16 rounded-2xl text-3xl shadow-lg",
} as const;

export function BrandMark({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { state, active } = useSeason();
  const theme = active && state ? SEASON_ICON_THEME[state.id] : SEASON_ICON_THEME.ordinary;
  const crossColor = theme.crossColor ?? "#ffffff";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center font-extrabold transition-all duration-300",
        SIZE_CLASSES[size],
        className
      )}
      style={{
        backgroundImage: `linear-gradient(to top right, ${theme.from}, ${theme.to})`,
        color: crossColor,
        boxShadow:
          size === "sm"
            ? undefined
            : `0 ${size === "lg" ? 12 : 6}px ${size === "lg" ? 28 : 16}px -6px ${theme.from}66`,
      }}
    >
      <span aria-hidden>✝</span>
      <SeasonLogoOrnament size={size === "md" ? undefined : size} />
    </div>
  );
}
