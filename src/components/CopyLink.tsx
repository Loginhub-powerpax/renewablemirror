"use client";

import { useState } from "react";
import { IconLink } from "./Icons";

export default function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="share-btn share-copy"
      aria-label="Copy link"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      <IconLink size={17} />
      <span>{copied ? "Copied!" : "Copy link"}</span>
    </button>
  );
}
