import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import { SITE_NAME, SITE_TAGLINE, getSiteHost } from "@/lib/site";

const WIDTH = 1200;
const HEIGHT = 630;

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

export function GET(request: NextRequest) {
  const title = truncate(
    request.nextUrl.searchParams.get("title")?.trim() || `${SITE_NAME} · ${SITE_TAGLINE}`,
    88,
  );
  const description = truncate(
    request.nextUrl.searchParams.get("description")?.trim() ||
      "Consola MQTT, broker demo local, dispositivos simulados y guía completa en español.",
    150,
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#0b1412",
        color: "#eef5f0",
        padding: 56,
        gap: 44,
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage:
            "linear-gradient(to right, rgba(238,245,240,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(238,245,240,0.05) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          paddingTop: 8,
          paddingBottom: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 58,
              height: 58,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 16,
              background: "#5fd4c4",
              color: "#04201c",
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            M
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: -0.5,
              }}
            >
              {SITE_NAME}
            </span>
            <span
              style={{
                fontSize: 15,
                color: "#9db2a9",
                letterSpacing: 2,
              }}
            >
              NEXT.JS 16 · MQTT.JS 5
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: 58,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: -2.2,
              display: "flex",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 24,
              lineHeight: 1.4,
              color: "#9db2a9",
              display: "flex",
            }}
          >
            {description}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 18,
            color: "#9db2a9",
          }}
        >
          <span
            style={{
              width: 36,
              height: 5,
              borderRadius: 99,
              background: "#f0b75a",
              display: "flex",
            }}
          />
          {getSiteHost()}/consola
        </div>
      </div>

      <div
        style={{
          width: 300,
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          borderRadius: 34,
          background: "#111e1b",
          border: "1px solid #243a34",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 180,
            height: 180,
            borderRadius: 999,
            border: "2px solid #5fd4c4",
            top: 96,
            left: 60,
            display: "flex",
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 120,
            height: 120,
            borderRadius: 999,
            background: "#12332e",
            top: 126,
            left: 90,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 54,
            height: 54,
            borderRadius: 999,
            background: "#f0b75a",
            top: 159,
            left: 123,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 22,
            height: 22,
            borderRadius: 999,
            background: "#5fd4c4",
            top: 78,
            left: 68,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 22,
            height: 22,
            borderRadius: 999,
            background: "#5fd4c4",
            top: 322,
            left: 72,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 22,
            height: 22,
            borderRadius: 999,
            background: "#5fd4c4",
            top: 376,
            left: 206,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 40,
            left: 30,
            right: 30,
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: "#9db2a9",
            fontSize: 16,
            fontFamily: "monospace",
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: "#6ee0af",
              display: "flex",
            }}
          />
          demo local · sin red
        </div>
      </div>
    </div>,
    { width: WIDTH, height: HEIGHT },
  );
}
