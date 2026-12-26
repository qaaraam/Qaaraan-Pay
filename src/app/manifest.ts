import type { MetadataRoute } from "next";

// What a phone needs to put Qaaraan Pay on its home screen as an app (a progressive web app).
// Opening it starts at the Account page (staff: the staff dashboard); anyone signed out is sent to sign-in first.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Qaaraan Pay",
    short_name: "Qaaraan Pay",
    description: "Save together. Everyone in the group sees every payment in and out.",
    start_url: "/start",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#0b1f4d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
