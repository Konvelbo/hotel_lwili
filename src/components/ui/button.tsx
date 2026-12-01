import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-none text-xs sm:text-[13px] font-sans uppercase tracking-[0.12em] font-medium ring-offset-background transition-[color,background-color,border-color,opacity,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#181513] text-white hover:bg-[#2c2622] active:bg-black border border-[#181513] shadow-sm",
        terracotta:
          "bg-[#b45309] text-white hover:bg-[#92400e] active:bg-[#78350f] border border-[#b45309] shadow-sm",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-none",
        outline:
          "border border-[#181513] bg-transparent text-[#181513] hover:bg-[#181513] hover:text-white",
        secondary:
          "bg-stone-100 text-[#181513] hover:bg-stone-200 border border-stone-200",
        ghost: "hover:bg-stone-100 hover:text-[#181513]",
        link: "text-[#b45309] underline-offset-4 hover:underline normal-case tracking-normal font-sans font-medium",
      },
      size: {
        default: "h-11 px-6 py-2.5",
        sm: "h-9 px-4 text-[11px]",
        lg: "h-13 px-8 text-sm",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  },
)
Button.displayName = "Button"

export { Button, buttonVariants }
