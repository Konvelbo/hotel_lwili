"use client";

import type * as React from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({
  theme = "light",
  position = "bottom-right",
  ...props
}: ToasterProps) => {
  return (
    <Sonner
      className="toaster group font-sans"
      gap={10}
      icons={{
        success: null,
        info: null,
        warning: null,
        error: null,
        loading: null,
      }}
      position={position}
      style={
        {
          "--border-radius": "0px",
          "--normal-bg": "#ffffff",
          "--normal-border": "#e7e5e4",
          "--normal-text": "#181513",
        } as React.CSSProperties
      }
      theme={theme}
      toastOptions={{
        classNames: {
          description: "text-[#57534e]! font-sans text-xs",
          title: "text-[#181513]! font-sans text-sm font-medium",
          toast:
            "rounded-none! border border-stone-200! bg-white! text-[#181513]! shadow-[0_12px_28px_-14px_rgba(20,18,16,0.2)]! font-sans",
        },
      }}
      visibleToasts={4}
      {...props}
    />
  );
};

export { Toaster };
