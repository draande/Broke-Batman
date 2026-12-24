import { ImageResponse } from "next/og";
import { brand } from "@/lib/brand";
export const alt = "Broke Batman — Gotham isn't paying the bills.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function SocialImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        background: "#101318",
        color: "#E9E5D8",
        borderBottom: "12px solid #E4BA58",
        position: "relative",
      }}
    >
      <svg width="160" height="100" viewBox={brand.markViewBox}>
        <path d={brand.markPath} fill="#E4BA58" />
        <path d={brand.tiePath} fill="#101318" />
      </svg>
      <div
        style={{
          display: "flex",
          fontSize: 78,
          fontWeight: 700,
          letterSpacing: "3px",
          marginTop: 22,
        }}
      >
        BROKE BATMAN
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 34,
          color: "#E4BA58",
          marginTop: 14,
        }}
      >
        Gotham isn&apos;t paying the bills.
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 22,
          color: "#9AA2B1",
          marginTop: 26,
        }}
      >
        Case Files · Bat-Inbox · Patrol Schedule · Batcomputer Intelligence
      </div>
    </div>,
    size,
  );
}
