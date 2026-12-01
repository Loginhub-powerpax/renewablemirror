"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Opens/closes the slide-in menu on small screens (the drawer itself is CSS). */
export default function MobileNavToggle() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.classList.toggle("nav-open", open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).classList?.contains("nav-backdrop")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="nav-drawer"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="burger" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </button>
      <div className="nav-backdrop" aria-hidden />
    </>
  );
}
