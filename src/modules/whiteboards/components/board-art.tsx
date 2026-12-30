import { getStroke } from "perfect-freehand";
import type { WhiteboardBackground } from "@/shared/supabase/database";
import { BOARD_HEIGHT, BOARD_WIDTH, type BoardBody } from "../lib/board";

export function BoardPaper({
  background,
  patternId,
}: {
  background: WhiteboardBackground;
  patternId: string;
}) {
  return (
    <>
      <defs>
        <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse">
          {background === "grid" ? (
            <path d="M 24 0 H 0 V 24" stroke="#ccc4b7" strokeWidth="1" fill="none" />
          ) : (
            <circle cx="12" cy="12" r="1.2" fill="#a19686" />
          )}
        </pattern>
      </defs>
      <rect
        width={BOARD_WIDTH}
        height={BOARD_HEIGHT}
        fill={background === "paper" ? "#faf4e8" : "#fff"}
      />
      {(background === "grid" || background === "dots") && (
        <rect width={BOARD_WIDTH} height={BOARD_HEIGHT} fill={`url(#${patternId})`} />
      )}
    </>
  );
}

export function BoardShape({ body, imageUrl }: { body: BoardBody; imageUrl?: string | null }) {
  const { x, y, color, opacity, size } = body;
  switch (body.kind) {
    case "stroke": {
      const outline = getStroke(
        body.points.map(([px, py, pressure]) => [px, py, pressure]),
        {
          size,
          thinning: body.tool === "highlighter" ? 0 : 0.55,
          simulatePressure: !body.stylus,
          smoothing: 0.6,
          streamline: 0.47,
          last: true,
        },
      );
      return (
        <path
          fill={color}
          opacity={opacity}
          transform={`translate(${x} ${y})`}
          d={
            outline.length
              ? `M ${outline.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join(" L ")} Z`
              : ""
          }
        />
      );
    }
    case "line":
      return (
        <line
          x1={x}
          y1={y}
          x2={x + body.width}
          y2={y + body.height}
          strokeWidth={size}
          stroke={color}
          strokeLinecap="round"
          opacity={opacity}
        />
      );
    case "rectangle":
      return (
        <rect
          x={Math.min(x, x + body.width)}
          y={Math.min(y, y + body.height)}
          width={Math.abs(body.width)}
          height={Math.abs(body.height)}
          fill="none"
          strokeWidth={size}
          stroke={color}
          opacity={opacity}
        />
      );
    case "ellipse":
      return (
        <ellipse
          cx={x + body.width / 2}
          cy={y + body.height / 2}
          rx={Math.abs(body.width) / 2}
          ry={Math.abs(body.height) / 2}
          fill="none"
          strokeWidth={size}
          stroke={color}
          opacity={opacity}
        />
      );
    case "text":
      return (
        <text
          x={x}
          y={y}
          fontFamily="sans-serif"
          fontSize={Math.max(12, size * 2)}
          fill={color}
          opacity={opacity}
        >
          {body.text.split("\n").map((line, index) => (
            <tspan key={index} x={x} dy={index ? "1.2em" : 0}>
              {line}
            </tspan>
          ))}
        </text>
      );
    case "image":
      return imageUrl ? (
        <image
          x={x}
          y={y}
          width={Math.abs(body.width)}
          height={Math.abs(body.height)}
          href={imageUrl}
          opacity={opacity}
        />
      ) : (
        <rect
          x={x}
          y={y}
          width={Math.abs(body.width)}
          height={Math.abs(body.height)}
          fill="#ddd5c8"
        />
      );
  }
}
