"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useApp } from "@/lib/store";

// Nạp động hộp thoại Tìm kiếm nhanh (35+ icon + hook wrapped/config & settings/public) chỉ khi người dùng mở Ctrl+K.
const CommandPaletteDialog = dynamic(() => import("./CommandPaletteDialog"), { ssr: false });

export const CommandPalette: React.FC = () => {
  const { isCommandPaletteOpen } = useApp();
  if (!isCommandPaletteOpen) return null;
  return <CommandPaletteDialog />;
};
