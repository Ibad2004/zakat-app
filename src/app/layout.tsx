import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Zakat",
  description: "Calculate your zakat, the right way",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
