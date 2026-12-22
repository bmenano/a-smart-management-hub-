import { useEffect, useRef, useState } from "react";

/** Fotografia do artigo; se falhar o carregamento mostra uma ilustração SVG em vez de uma caixa partida. */
export function ItemImage({
  src,
  alt,
  prioridade = false,
  className = "",
}: {
  src: string;
  alt: string;
  prioridade?: boolean;
  className?: string;
}) {
  const [falhou, setFalhou] = useState(!src);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setFalhou(!src);
  }, [src]);
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFalhou(true);
  }, [src]);

  if (falhou) {
    return (
      <svg
        role="img"
        aria-label={alt}
        viewBox="0 0 400 400"
        preserveAspectRatio="xMidYMid slice"
        className={className}
        data-testid="foto-fallback"
      >
        <defs>
          <linearGradient id="fb" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--cta-from)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--cta-to)" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="url(#fb)" />
        <circle cx="310" cy="90" r="46" fill="var(--sun)" opacity="0.9" />
        <path
          d="M0 320 L120 210 L200 280 L280 190 L400 310 L400 400 L0 400 Z"
          fill="var(--card)"
          opacity="0.28"
        />
        <text
          x="28"
          y="372"
          fontFamily="var(--font-display)"
          fontWeight="700"
          fontSize="120"
          fill="var(--card)"
          opacity="0.95"
        >
          {alt.trim().charAt(0).toUpperCase() || "X"}
        </text>
      </svg>
    );
  }
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      className={className}
      loading={prioridade ? "eager" : "lazy"}
      fetchPriority={prioridade ? "high" : "auto"}
      onError={() => setFalhou(true)}
      draggable={false}
    />
  );
}
