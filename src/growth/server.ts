import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { healthDatabase } from "@/src/health/database";
import { channels } from "./model";
export function growth() {
  return process.env.KK_GROWTH_ENABLED === "true" ? healthDatabase() : null;
}
export async function channel() {
  const value = (await cookies()).get("kk_source")?.value;
  return value && channels.includes(value) ? value : "Unknown";
}
export async function record(event: string, ref: string, brief?: string) {
  try {
    const db = growth();
    if (!db) return;
    let origin = brief ? "Unknown" : await channel();
    if (brief) {
      const { data } = await db
        .from("kk_conversions")
        .select("channel")
        .eq("event", brief)
        .eq("ref", ref)
        .maybeSingle();
      origin = data?.channel || "Unknown";
    }
    const { error } = await db
      .from("kk_conversions")
      .insert({ event, ref, channel: origin });
    if (error && error.code !== "23505")
      console.error("Conversion write failed", event);
  } catch {
    console.error("Conversion unavailable", event);
  }
}
export function track(event: string, ref: string, brief?: string) {
  if (process.env.KK_GROWTH_ENABLED === "true")
    after(() => record(event, ref, brief));
}
