interface SparklineProps {
  values: number[];
  label: string;
  className?: string;
}

export function Sparkline({ values, label, className = "" }: SparklineProps) {
  const width = 120;
  const height = 34;
  const pad = 3;
  const safeValues = values.length > 0 ? values : [0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = max - min || 1;

  const coordinates = safeValues.map((value, index) => {
    const x =
      safeValues.length === 1
        ? width / 2
        : pad + (index / (safeValues.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return { x, y };
  });

  const points = coordinates.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

  const areaPoints = `${pad},${height - pad} ${points} ${width - pad},${height - pad}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={`h-9 w-full ${className}`}
      preserveAspectRatio="none"
    >
      <title>{label}</title>
      {coordinates.length > 1 ? (
        <>
          <polygon points={areaPoints} fill="currentColor" opacity="0.13" />
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </>
      ) : null}
      {coordinates.length === 1 ? (
        <circle
          cx={(coordinates[0]?.x ?? width / 2).toFixed(2)}
          cy={(coordinates[0]?.y ?? height / 2).toFixed(2)}
          r="2.2"
          fill="currentColor"
        />
      ) : null}
    </svg>
  );
}
