import '../../globals.css';

export const metadata = { title: 'PinGPT', referrer: 'no-referrer' };

export default function AppLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
