"use client";
import { useState, useRef } from "react";
import { signal } from "@/components/Conversions";
import { areas, assess } from "../../../src/health-score";

export default function Score({
  preview = false,
  ready = false,
}: {
  preview?: boolean;
  ready?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() => Array(10).fill(-1));
  const [state, status] = useState("idle");
  const started = useRef(false), completed = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const area = areas[step],
    result = assess(answers);
  function move(next: number) {
    if (next === 5 && !completed.current && !preview) {
      completed.current = true;
      signal("Health completed");
    }
    setStep(next);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  const priorities = result?.rows.filter((r) => r.score < 100).slice(0, 2);
  return (
    <main className="health" data-clarity-mask="true">
      <div>
        <p className="eyebrow">
          KK Procurement Solutions &nbsp; / &nbsp; Free assessment
        </p>
        <h1 ref={heading} tabIndex={-1}>
          Procurement Health Score
        </h1>
        {area ? (
          <>
            <p>10 questions · About 3 minutes · No email required</p>
            <div className="track">
              {areas.map((a, i) => (
                <span key={a.name} className={i <= step ? "active" : ""} />
              ))}
            </div>
            <section key={step}>
              <p className="eyebrow">Step {step + 1} of 5</p>
              <h2>{area.name}</h2>
              {area.questions.map(([question, ...options], i) => {
                const index = step * 2 + i;
                return (
                  <fieldset key={question}>
                    <legend>{question}</legend>
                    {options.slice(0, 3).map((option, j) => (
                      <label key={option}>
                        <input
                          type="radio"
                          name={String(index)}
                          checked={answers[index] === j}
                          onChange={() => {
                            if (!started.current && !preview) { started.current=true; signal("Health started"); }
                            setAnswers(
                              answers.map((v, k) => (k === index ? j : v)),
                            );
                          }}
                        />
                        {option}
                      </label>
                    ))}
                  </fieldset>
                );
              })}
              <footer>
                <button disabled={!step} onClick={() => move(step - 1)}>
                  Back
                </button>
                <button
                  className="primary"
                  disabled={answers.slice(step * 2, step * 2 + 2).includes(-1)}
                  onClick={() => move(step + 1)}
                >
                  {step === 4 ? "See my score" : "Continue"} →
                </button>
              </footer>
            </section>
            <p>Your answers stay in this tab unless you request a review.</p>
          </>
        ) : (
          result && (
            <>
              <section aria-live="polite">
                <p className="eyebrow">Your results</p>
                <h2>
                  <strong>{result.score}</strong> / 100
                </h2>
                {result.rows.map((r) => (
                  <div key={r.name} className="metric">
                    {r.name} <b>{r.score}%</b>
                    <progress max="100" value={r.score} />
                  </div>
                ))}
                <p>
                  Each answer earns 0, 5, or 10 points. Each area accounts for
                  20 points. This self-assessment reflects your reported
                  practices and does not predict savings or rank you against
                  other companies.
                </p>
              </section>
              <h2>Where to focus next</h2>
              {priorities?.length ? (
                priorities.map((r) => (
                  <section key={r.name}>
                    <h3>{r.name}</h3>
                    <p>{r.action}</p>
                    <a target="_blank" rel="noopener noreferrer" href={r.href}>
                      {r.offer} →
                    </a>
                  </section>
                ))
              ) : (
                <section>
                  <h3>Maintain your results</h3>
                  <p>
                    Check one recent purchase against your process each quarter
                    and track any exceptions.
                  </p>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href="/market-intelligence"
                  >
                    Monitor market trends →
                  </a>
                </section>
              )}
              {ready || preview ? (
                <section>
                  <h2>Want a second opinion?</h2>
                  {state === "done" ? (
                    <p role="status">
                      We accept one request per email per UTC day. Our team will
                      review the first submission.
                    </p>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (preview) {
                          status("preview");
                          return;
                        }
                        const fields = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        status("busy");
                        try {
                          const res = await fetch("/api/health-score", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ ...fields, answers }),
                          });
                          status(res.ok ? "done" : "error");
                        } catch {
                          status("error");
                        }
                      }}
                    >
                      <p>
                        Optional · Ask our team to discuss your results. Only
                        the first request per email each day (UTC) is saved.
                      </p>
                      <input
                        hidden
                        name="website"
                        tabIndex={-1}
                        autoComplete="off"
                      />
                      <label>
                        Company
                        <input
                          required
                          name="company"
                          maxLength={120}
                          pattern=".*\S.*"
                          autoComplete="organization"
                        />
                      </label>
                      <label>
                        Work email
                        <input
                          required
                          name="email"
                          type="email"
                          maxLength={200}
                          autoComplete="email"
                        />
                      </label>
                      <label>
                        <input required type="checkbox" name="consent" />I agree
                        to share my answers, scores, and contact details with KK
                        Procurement Solutions for this review and receive my results and a reply by email.
                      </label>
                      <a
                        target="_blank"
                        rel="noopener noreferrer"
                        href="/privacy-policy"
                      >
                        Privacy policy
                      </a>
                      <footer>
                        <button className="primary" disabled={state === "busy"}>
                          {preview
                            ? "Simulate request"
                            : state === "busy"
                              ? "Submitting…"
                              : "Request a review"}
                        </button>
                      </footer>
                      {state === "preview" && (
                        <p role="status">Preview only. Nothing was sent.</p>
                      )}
                      {state === "error" && (
                        <p role="alert">
                          We couldn’t confirm your request. Check your details
                          or{" "}
                          <a
                            target="_blank"
                            rel="noopener noreferrer"
                            href="/contact"
                          >
                            contact us directly
                          </a>
                          .
                        </p>
                      )}
                    </form>
                  )}
                </section>
              ) : (
                <section>
                  <h2>Want a second opinion?</h2>
                  <p>
                    Your score stays private. Tell us which area you’d like to
                    discuss.
                  </p>
                  <a target="_blank" rel="noopener noreferrer" href="/contact">
                    Contact our team →
                  </a>
                </section>
              )}
              <footer>
                {state !== "done" && (
                  <button
                    disabled={state === "busy"}
                    onClick={() => {
                      status("idle");
                      move(4);
                    }}
                  >
                    Edit answers
                  </button>
                )}
                <button
                  disabled={state === "busy"}
                  onClick={() => {
                    status("idle");
                    setAnswers(Array(10).fill(-1));
                    started.current = completed.current = false;
                    move(0);
                  }}
                >
                  Start over
                </button>
              </footer>
            </>
          )
        )}
      </div>
    </main>
  );
}
