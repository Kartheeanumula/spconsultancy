import './globals.css';

export const metadata = {
  title: 'SP Consultancy | Lead Desk',
  description: 'Private lead discovery and profile management workspace for SP Consultancy.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
