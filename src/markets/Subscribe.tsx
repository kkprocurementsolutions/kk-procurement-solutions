"use client";
import { useState } from "react";
import { indicators } from "./data";
export function Subscribe({
  slug,
  preview = false,
}: {
  slug?: string;
  preview?: boolean;
}) {
  const [state, set] = useState("");
  return (
    <section className="box" data-clarity-mask="true">
      <h2>Get free market updates</h2>
      <p>
        Choose your materials. Get an email when monthly indexes update, with
        moves of 5% or more highlighted and questions to ask suppliers.
      </p>
      {state === "sent" ? (
        <p role="status">
          {preview
            ? "Preview only. No email sent."
            : "Check your inbox to confirm your choices. Allow 15 minutes before requesting another link."}
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            if (!fields.getAll("topic").length) {
              set("choose");
              return;
            }
            set("sending");
            if (preview) {
              set("sent");
              return;
            }
            try {
              const r = await fetch("/api/market-alerts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  email: fields.get("email"),
                  topics: fields.getAll("topic"),
                  website: fields.get("website"),
                  consent: fields.has("consent"),
                }),
              });
              set(r.ok ? "sent" : "error");
            } catch {
              set("error");
            }
          }}
        >
          <fieldset
            style={{
              border: 0,
              padding: 0,
              display: "flex",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <legend>My indicators</legend>
            {indicators.map((i) => (
              <label key={i.slug}>
                <input
                  type="checkbox"
                  style={{ width: "auto", display: "inline-block" }}
                  name="topic"
                  value={i.slug}
                  defaultChecked={slug === i.slug}
                />{" "}
                {i.name}
              </label>
            ))}
          </fieldset>
          <input
            style={{ display: "none" }}
            hidden
            name="website"
            tabIndex={-1}
            autoComplete="off"
          />
          <label>
            Work email{" "}
            <input
              style={{
                display: "block",
                maxWidth: "100%",
                padding: 10,
                border: "1px solid #789",
              }}
              name="email"
              required
              type="email"
              maxLength={200}
            />
          </label>
          <label style={{ display: "block", margin: "16px 0" }}>
            <input
              style={{ width: "auto", display: "inline-block" }}
              type="checkbox"
              name="consent"
              required
            />{" "}
            Send me KK market updates for the selections above. Confirming
            replaces my previous choices. I can unsubscribe anytime.
          </label>
          <button
            style={{
              padding: "12px 18px",
              borderRadius: 8,
              background: "#115e59",
              color: "white",
            }}
            disabled={state === "sending"}
          >
            {state === "sending" ? "Sending…" : "Send confirmation link"}
          </button>{" "}
          · <a href="/privacy-policy">Privacy policy</a>
          {state === "choose" && (
            <p role="alert">Choose at least one indicator.</p>
          )}
          {state === "error" && (
            <p role="alert">
              Could not request updates. Check your email address or try later.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
