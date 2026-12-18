"use client";

import React, { useEffect, useState } from "react";
import NumberFlow, { type Format } from "@number-flow/react";

interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  locales?: string;
  format?: Format;
}

/**
 * Hiển thị số nhảy mượt bằng `@number-flow/react`, tự fallback sang văn bản thường khi giảm chuyển động hoặc lúc SSR.
 */
export function AnimatedNumber({ value, suffix = "", prefix = "", className, locales = "vi-VN", format }: AnimatedNumberProps) {
  const [mounted, setMounted] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setMounted(true);
    setReduced(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  }, []);

  if (!mounted || reduced) {
    return (
      <span className={className}>
        {prefix}
        {value.toLocaleString(locales, format)}
        {suffix}
      </span>
    );
  }

  return (
    <span className={className}>
      {prefix}
      <NumberFlow value={value} locales={locales} format={format} />
      {suffix}
    </span>
  );
}
