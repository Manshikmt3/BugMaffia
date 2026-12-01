import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

export const metadata = {
  title: "BugMaffia – The Code Has a New Boss.",
  description:
    "BugMaffia code review finds bugs, optimization issues, and readability improvements.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans">
        {children}
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
