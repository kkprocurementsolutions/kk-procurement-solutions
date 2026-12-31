export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  title: "Market email preferences · KK Procurement Solutions",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#071729",
          color: "white",
          fontFamily: "system-ui",
        }}
      >
        {children}
      </body>
    </html>
  );
}
