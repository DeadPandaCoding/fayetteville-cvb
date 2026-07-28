import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fayetteville Area CVB — Booking Requests",
  description:
    "Coordinate venue booking requests between event planners, venue managers, and the CVB.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <div className="min-h-screen flex flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
