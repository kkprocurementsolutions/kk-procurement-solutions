import "server-only";
import { unstable_cache } from "next/cache";
import snapshot from "./snapshot.json";
import { refresh } from "./data";
export const readings = unstable_cache(
  async () =>
    Promise.all(
      snapshot.map((old) =>
        refresh(old, async (url) => {
          const r = await fetch(url, {
            cache: "no-store",
            signal: AbortSignal.timeout(12000),
          });
          if (!r.ok) throw Error("BLS unavailable");
          return r.json();
        }),
      ),
    ),
  ["kk-bls-monthly-v1"],
  { revalidate: 86400, tags: ["kk-bls-monthly-v1"] },
);
