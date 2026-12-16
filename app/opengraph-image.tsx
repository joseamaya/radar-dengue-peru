import { ImageResponse } from "next/og";

export const alt = "Radar Dengue Perú — Estado del dengue por región";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #082f2b 0%, #0f766e 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 96, fontWeight: 800 }}>
          Radar Dengue Perú
        </div>
        <div style={{ marginTop: 24, fontSize: 40, color: "#99f6e4" }}>
          Estado del dengue por región
        </div>
        <div style={{ marginTop: 16, fontSize: 28, color: "rgba(255,255,255,0.7)" }}>
          Casos · Incidencia · Defunciones · Tendencia semanal
        </div>
      </div>
    ),
    size,
  );
}
