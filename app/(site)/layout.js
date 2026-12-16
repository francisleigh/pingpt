import Link from 'next/link';
import '../globals.css';

export const metadata = {
  title: 'PinGPT',
  description: "PinGPT turns the pins you've saved into reference images for AI image generation.",
};

export default function SiteLayout({ children }) {
  return (
    <html lang="en">
      <body className="site">
        <header>
          <Link className="brand" href="/">PinGPT</Link>
          <nav><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        </header>
        {children}
        <footer>
          <nav><Link href="/">Home</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of service</Link></nav>
          <p>PinGPT is an independent project and is not affiliated with, endorsed by or sponsored by Pinterest.</p>
        </footer>
      </body>
    </html>
  );
}
