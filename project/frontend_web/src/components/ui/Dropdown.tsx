import React, { useEffect, useId, useRef, useState } from "react";

type DropdownAlign = "left" | "right";

type DropdownProps = {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: DropdownAlign;
  className?: string;
  menuClassName?: string;
  triggerClassName?: string;
};

export function Dropdown({
  trigger,
  children,
  align = "right",
  className,
  menuClassName,
  triggerClassName,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const dropdownId = useId();
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current && !ref.current.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  const menuStyle: React.CSSProperties =
    align === "left" ? { left: 0, right: "auto" } : { right: 0, left: "auto" };

  return (
    <div className={`dropdown ${className ?? ""}`} ref={ref}>
      <button
        type="button"
        className={triggerClassName ?? "account-trigger"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={dropdownId}
        onClick={() => setOpen((prev) => !prev)}
      >
        {trigger}
      </button>

      {open ? (
        <div
          id={dropdownId}
          role="menu"
          className={`dropdown-menu ${menuClassName ?? ""}`}
          style={menuStyle}
          onClick={(event) => {
            const target = event.target as HTMLElement | null;
            if (target && target.closest("[data-dropdown-close]")) {
              setOpen(false);
            }
          }}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
