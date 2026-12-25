import './globals.css';

export const metadata = {
  title: 'School Management · ប្រព័ន្ធគ្រប់គ្រងសាលា',
  description: 'School management for kindergarten to grade 12',
};

export default function RootLayout({ children }) {
  return (
    <html lang="km" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
