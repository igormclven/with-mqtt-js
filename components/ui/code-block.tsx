import { CopyButton } from "@/components/ui/copy-button";

interface CodeBlockProps {
  code: string;
  title?: string;
  className?: string;
}

export function CodeBlock({ code, title, className = "" }: CodeBlockProps) {
  return (
    <div className={`code-block ${className}`}>
      <div className="code-block-head">
        <span>{title ?? "Código"}</span>
        <CopyButton value={code} label="Copiar" copiedLabel="Copiado" />
      </div>
      <pre tabIndex={0} aria-label={title ? `Código: ${title}` : "Código de ejemplo"}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
