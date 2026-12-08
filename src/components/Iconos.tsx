// Iconos de línea de Aparta: mismo trazo redondeado que Turnito (2 px a 20 px).
type P = { size?: number; className?: string; title?: string };

function Svg({ size = 18, className, title, children }: P & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      className={`shrink-0 ${className ?? ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {children}
    </svg>
  );
}

export const IcCheck = (p: P) => (
  <Svg {...p}>
    <path d="M4.5 10.5 8.2 14 15.5 6" />
  </Svg>
);
export const IcReloj = (p: P) => (
  <Svg {...p}>
    <circle cx="10" cy="10" r="7" />
    <path d="M10 6v4l2.6 1.8" />
  </Svg>
);
export const IcExterno = (p: P) => (
  <Svg {...p}>
    <path d="M11 4h5v5M16 4l-7 7M14 12v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3" />
  </Svg>
);
export const IcAtras = (p: P) => (
  <Svg {...p}>
    <path d="M12 5 7 10l5 5" />
  </Svg>
);
export const IcDescarga = (p: P) => (
  <Svg {...p}>
    <path d="M10 3.5v9M6 9l4 4 4-4M4 16h12" />
  </Svg>
);
export const IcCampana = (p: P) => (
  <Svg {...p}>
    <path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.3 1.5H3.7z" />
    <path d="M8.3 17a1.8 1.8 0 0 0 3.4 0" />
  </Svg>
);
export const IcSilencio = (p: P) => (
  <Svg {...p}>
    <path d="M7 5.3A5 5 0 0 1 15 9v4.5l1.3 1.5H6M5 9v4.5L3.7 15" />
    <path d="M8.3 17a1.8 1.8 0 0 0 3.4 0M3 3l14 14" />
  </Svg>
);
export const IcFila = (p: P) => (
  <Svg {...p}>
    <path d="M4 6h12M4 10h12M4 14h7" />
  </Svg>
);
export const IcLlave = (p: P) => (
  <Svg {...p}>
    <circle cx="7" cy="13" r="3.2" />
    <path d="m9.3 10.7 6.2-6.2M13.2 6.8l1.8 1.8M11.4 8.6l1.4 1.4" />
  </Svg>
);
export const IcDevolver = (p: P) => (
  <Svg {...p}>
    <path d="M7.5 5 4 8.5 7.5 12" />
    <path d="M4 8.5h8a4 4 0 0 1 0 8H9" />
  </Svg>
);
export const IcAviso = (p: P) => (
  <Svg {...p}>
    <circle cx="10" cy="10" r="7.2" />
    <path d="M10 6.2v4.4" />
    <circle cx="10" cy="13.7" r="0.6" fill="currentColor" />
  </Svg>
);
export const IcRayo = (p: P) => (
  <svg viewBox="0 0 16 16" width={p.size ?? 14} height={p.size ?? 14} className={p.className} aria-hidden="true">
    <path d="M9.5 1 3 9h4l-1 6 6.5-8h-4z" fill="currentColor" />
  </svg>
);
export const IcMas = (p: P) => (
  <Svg {...p}>
    <path d="M10 4.5v11M4.5 10h11" />
  </Svg>
);
