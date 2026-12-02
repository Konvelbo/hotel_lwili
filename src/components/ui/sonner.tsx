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
      position={position}
      style={
        {
          "--border-radius": "0px",
          "--normal-bg": "var(--popover)",
          "--normal-border": "var(--border)",
          "--normal-text": "var(--popover-foreground)",
        } as React.CSSProperties
      }
      theme={theme}
      toastOptions={{
        classNames: {
          description: "text-muted-foreground! font-sans",
          toast: "rounded-none! border border-stone-300 shadow-lg font-sans",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
