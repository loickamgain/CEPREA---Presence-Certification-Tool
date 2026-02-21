import React from "react";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  const classes = ["w-full", className].filter(Boolean).join(" ");
  return <input ref={ref} className={classes} {...props} />;
});

Input.displayName = "Input";
