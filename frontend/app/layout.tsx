import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { Theme } from "../components/theme";
export const metadata = {
  title: "FlexAI · Train with intent",
  description:
    "Personal training, measurable progress, and evidence-informed coaching.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={GeistSans.className}>
      <body>
        <Theme>{children}</Theme>
      </body>
    </html>
  );
}
