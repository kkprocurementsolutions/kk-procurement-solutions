import type { ReactNode } from "react";

export default function StudioLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en" style={{ height: "100%" }}>
      <body style={{ margin: 0, height: "100%" }}>
        {children}
      </body>
    </html>
  );
}
