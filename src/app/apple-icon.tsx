import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #123D31 0%, #0B2921 60%, #071B15 100%)",
          borderRadius: 36,
          border: "4px solid rgba(212, 180, 119, 0.55)",
        }}
      >
        <div
          style={{
            width: 88,
            height: 88,
            transform: "rotate(45deg)",
            border: "5px solid #D4B477",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 8,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              background: "#EAD4A6",
              borderRadius: 4,
            }}
          />
        </div>
      </div>
    ),
    { ...size }
  );
}
