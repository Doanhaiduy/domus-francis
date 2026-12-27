"use client";

// Giữ trình nghe sự kiện nhẹ ở Root Layout; mã nguồn trình xem ảnh đầy đủ chỉ nạp khi người dùng bấm xem ảnh.
import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { IMAGE_VIEWER_EVENT, type ViewerImage } from "@/lib/image-viewer";

const ImageViewerModal = dynamic(() => import("./ImageViewerModal"), { ssr: false });

export function ImageViewerHost() {
  const [state, setState] = useState<{ images: ViewerImage[]; index: number } | null>(null);
  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ images: ViewerImage[]; index: number }>).detail;
      if (d?.images?.length) setState({ images: d.images, index: d.index ?? 0 });
    };
    window.addEventListener(IMAGE_VIEWER_EVENT, onOpen);
    return () => window.removeEventListener(IMAGE_VIEWER_EVENT, onOpen);
  }, []);
  const close = useCallback(() => setState(null), []);
  if (!state) return null;
  return <ImageViewerModal images={state.images} start={state.index} onClose={close} />;
}
