import React from "react";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => {
  const classes = ["w-full", className].filter(Boolean).join(" ");
  return <select ref={ref} className={classes} {...props} />;
});

Select.displayName = "Select";
