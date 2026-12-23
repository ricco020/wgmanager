import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/check`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/allowedips`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/wgdashboard`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/wireguard-contabo`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/fr/wireguard-contabo`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/de/wireguard-contabo`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/es/wireguard-contabo`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/wg-easy`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/keys`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/qr`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/signup`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/legal`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
