"use client";

import React, { useState } from "react";
import { Package } from "lucide-react";

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackText?: string;
}

export function SafeImage({
  src,
  alt,
  className = "h-full w-full object-cover",
  fallbackText,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#F3EFE8] p-3 text-center text-[#78716C]">
        <Package className="h-7 w-7 opacity-60" />
        {fallbackText && (
          <span className="line-clamp-2 text-[11px] font-medium leading-tight">
            {fallbackText}
          </span>
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
