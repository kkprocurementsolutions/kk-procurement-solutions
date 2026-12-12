import { DecisionForm } from "./decision-form";
export type Message = {
  kind: "question" | "reply" | "approve";
  revision: number;
  body: string;
};
export function Conversation({ messages }: { messages: Message[] }) {
  return (
    <div className="space-y-3">
      {messages
        .filter((m) => m.kind !== "approve")
        .map((m) => (
          <div key={m.revision} className="mt-4 border-l-2 border-sky-600 pl-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              {m.kind === "reply" ? "Customer reply" : "Question from KK"}
            </p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">
              {m.body}
            </p>
          </div>
        ))}
    </div>
  );
}
export function ReviewStatus({
  project,
  messages,
}: {
  project: string;
  messages: Message[];
}) {
  const latest = messages.at(-1);
  return (
    <>
      <p role="status" className="mt-3 font-semibold text-sky-200">
        {latest?.kind === "question"
          ? "More information needed"
          : latest?.kind === "reply"
            ? "Reply received · awaiting review"
            : "Awaiting scope review"}
      </p>
      <p className="mt-2 text-sm text-slate-300">
        No payment is due. Check this page for updates.
      </p>
      <Conversation messages={messages} />
      {latest?.kind === "question" && (
        <DecisionForm
          key={latest.revision}
          project={project}
          revision={latest.revision}
          decision="reply"
        />
      )}
    </>
  );
}
