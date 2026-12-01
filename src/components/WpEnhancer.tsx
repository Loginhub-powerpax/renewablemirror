"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Adds to server-rendered WordPress/Elementor HTML the small bits of behaviour that
 * normally come from WordPress JavaScript:
 *  - shows Elementor elements that wait for JS animations / lazy backgrounds
 *  - submits Contact Form 7 forms through /api/cf7/[id]
 *  - internal links use client-side navigation
 */
export default function WpEnhancer({ targetId }: { targetId: string }) {
  const router = useRouter();

  useEffect(() => {
    const root = document.getElementById(targetId);
    if (!root) return;

    root.querySelectorAll(".elementor-invisible").forEach((el) => el.classList.remove("elementor-invisible"));
    root.querySelectorAll(".e-con, .elementor-element").forEach((el) => el.classList.add("e-lazyloaded"));

    // Contact Form 7
    const forms = Array.from(root.querySelectorAll<HTMLFormElement>("form.wpcf7-form"));
    const handlers = forms.map((form) => {
      const handler = async (e: SubmitEvent) => {
        e.preventDefault();
        const id = (form.querySelector('input[name="_wpcf7"]') as HTMLInputElement | null)?.value;
        const out = form.querySelector(".wpcf7-response-output") as HTMLElement | null;
        if (!id) return;
        form.querySelectorAll(".wpcf7-not-valid-tip").forEach((n) => n.remove());
        form.classList.add("submitting");
        try {
          const res = await fetch(`/api/cf7/${id}/`, { method: "POST", body: new FormData(form) });
          const data = await res.json();
          for (const f of data.invalid_fields || []) {
            const wrap = form.querySelector(`[data-name="${f.field}"]`);
            if (wrap) {
              const tip = document.createElement("span");
              tip.className = "wpcf7-not-valid-tip";
              tip.textContent = f.message;
              wrap.appendChild(tip);
            }
          }
          if (out) {
            out.textContent = data.message || "Something went wrong.";
            out.setAttribute("data-status", data.status || "error");
          }
          if (data.status === "mail_sent") form.reset();
        } catch {
          if (out) out.textContent = "Could not send your message. Please try again.";
        } finally {
          form.classList.remove("submitting");
        }
      };
      form.addEventListener("submit", handler);
      return () => form.removeEventListener("submit", handler);
    });

    // Client-side navigation for internal links
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("/") || href.startsWith("//") || /^\/(wp-content|wp-admin|feed)\b/.test(href) || /\.\w{2,4}$/.test(href)) return;
      e.preventDefault();
      router.push(href);
    };
    root.addEventListener("click", onClick);

    return () => {
      handlers.forEach((off) => off());
      root.removeEventListener("click", onClick);
    };
  }, [targetId, router]);

  return null;
}
