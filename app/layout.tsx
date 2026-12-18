import type { Metadata } from "next";
import { ActionLoadingProvider } from "@/components/action-loading-provider";
import { ToastProvider } from "@/components/toast-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Friends & Fund",
  description: "Private monthly savings and deposit tracker for trusted friend groups."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <ActionLoadingProvider>{children}</ActionLoadingProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
