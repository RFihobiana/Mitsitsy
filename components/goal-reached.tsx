/** Celebration shown instead of the bars once the savings goal is reached. Decorative only. */
const CONFETTI = [
  { x: 28, color: "--save", delay: "0s", shape: "rect" },
  { x: 52, color: "--want", delay: "0.6s", shape: "circle" },
  { x: 74, color: "--need", delay: "1.2s", shape: "rect" },
  { x: 126, color: "--save", delay: "0.3s", shape: "circle" },
  { x: 148, color: "--want", delay: "0.9s", shape: "rect" },
  { x: 172, color: "--need", delay: "1.5s", shape: "circle" },
  { x: 40, color: "--want", delay: "1.8s", shape: "circle" },
  { x: 160, color: "--save", delay: "2.1s", shape: "rect" },
] as const;

export function GoalReached() {
  return (
    <div className="flex justify-center py-2">
      <svg
        viewBox="0 0 200 160"
        className="h-44 w-full max-w-[240px]"
        aria-hidden="true"
      >
        {CONFETTI.map((c, i) => (
          <g
            key={i}
            className="animate-fall motion-reduce:animate-none"
            style={{ animationDelay: c.delay }}
          >
            {c.shape === "rect" ? (
              <rect
                x={c.x}
                y={14}
                width={7}
                height={10}
                rx={1.5}
                fill={`hsl(var(${c.color}))`}
              />
            ) : (
              <circle cx={c.x} cy={19} r={4.5} fill={`hsl(var(${c.color}))`} />
            )}
          </g>
        ))}

        <g className="animate-cheer motion-reduce:animate-none text-primary">
          {/* arms up, legs, body */}
          <g
            stroke="currentColor"
            strokeWidth={9}
            strokeLinecap="round"
            fill="none"
          >
            <path d="M100 86 L68 52" />
            <path d="M100 86 L132 52" />
            <path d="M100 82 L100 116" />
            <path d="M100 116 L84 146" />
            <path d="M100 116 L116 146" />
          </g>
          {/* hands */}
          <circle cx={66} cy={49} r={7} fill="currentColor" />
          <circle cx={134} cy={49} r={7} fill="currentColor" />
          {/* head */}
          <circle cx={100} cy={62} r={19} fill="currentColor" />
          {/* face */}
          <circle cx={93} cy={58} r={2.4} fill="hsl(var(--card))" />
          <circle cx={107} cy={58} r={2.4} fill="hsl(var(--card))" />
          <path
            d="M91 66 Q100 76 109 66"
            stroke="hsl(var(--card))"
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </svg>
    </div>
  );
}
