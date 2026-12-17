import "./globals.css";

export const metadata = {
  title: "deepset LinkedIn short-cut ads: review",
  description: "Private review for deepset. This is not an official deepset website.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
