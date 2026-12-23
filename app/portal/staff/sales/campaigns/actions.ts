"use server";
import { redirect } from "next/navigation";
import { access } from "../access";
import { path, update } from "./review";
export async function record(f: FormData) {
  const { user, db } = await access(true);
  const id = String(f.get("id")),
    index = String(f.get("index"));
  if (!/^[SL]\d+$/.test(id) || !/^[0-4]$/.test(index))
    redirect(path + "?notice=invalid");
  const back = path + "?account=" + id + "&step=" + index + "&notice=";
  const { data: a } = await db
    .from("kk_sales_accounts")
    .select("id,revision,profile,stage,owner,campaign_review")
    .eq("id", id)
    .maybeSingle();
  if (!a || String(a.revision) !== f.get("revision"))
    redirect(back + "conflict");
  const patch = update(a, f, user.id);
  if (!patch) redirect(back + "invalid");
  const { data, error } = await db
    .from("kk_sales_accounts")
    .update(patch)
    .eq("id", id)
    .eq("revision", a.revision)
    .eq("stage", a.stage)
    .select("id")
    .maybeSingle();
  if (!data || error) redirect(back + "conflict");
  redirect(back + "saved");
}
