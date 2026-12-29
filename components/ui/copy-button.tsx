"use client";

import { useEffect, useRef, useState } from "react";

import { CheckIcon, CopyIcon } from "@/components/icons";

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Se intenta el método alternativo.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

interface CopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  iconOnly?: boolean;
  className?: string;
  title?: string;
}

export function CopyButton({
  value,
  label = "Copiar",
  copiedLabel = "Copiado",
  iconOnly = false,
  className = "",
  title,
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyText(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    setState(ok ? "copied" : "error");
    timerRef.current = setTimeout(() => setState("idle"), 1800);
  };

  const visibleLabel = state === "copied" ? copiedLabel : state === "error" ? "Error" : label;

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className={`icon-button ${className}`}
        aria-label={state === "copied" ? copiedLabel : label}
        title={title ?? label}
      >
        {state === "copied" ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`btn btn-ghost btn-sm ${className}`}
      aria-label={title}
    >
      {state === "copied" ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
      <span aria-live="polite">{visibleLabel}</span>
    </button>
  );
}
