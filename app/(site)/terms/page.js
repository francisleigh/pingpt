import Link from 'next/link';

export const metadata = { title: 'Terms of service · PinGPT' };

export default function Terms() {
  return (
    <main className="doc">
      <h1>Terms of service</h1>
      <p className="muted">Last updated: 16 December 2026</p>

      <p>These terms apply to your use of PinGPT. By using PinGPT you agree to them. If you don&apos;t agree, please don&apos;t use it.</p>

      <h2>What PinGPT is</h2>
      <p>PinGPT is a small, free, personal project. It lets you sign in with Pinterest, choose pins from your own boards, and use them as reference images for AI image generation.</p>

      <h2>Your Pinterest account</h2>
      <ul>
        <li>You sign in through Pinterest&apos;s official sign-in, and PinGPT only asks for read-only access. PinGPT never posts, edits or deletes anything on your Pinterest account.</li>
        <li>Your use of Pinterest content through PinGPT must also follow <a href="https://policy.pinterest.com/terms-of-service">Pinterest&apos;s Terms of Service</a>.</li>
        <li>You can remove PinGPT&apos;s access at any time in your Pinterest account settings.</li>
      </ul>

      <h2>Content</h2>
      <ul>
        <li>Pins and the images in them belong to their owners. PinGPT claims no ownership of them.</li>
        <li>Only use pins as references in ways you have the right to. Don&apos;t use PinGPT to copy, redistribute or sell other people&apos;s work.</li>
        <li>Images generated with PinGPT are produced by a third-party AI provider (OpenAI) and are subject to its terms. You are responsible for how you use them.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>Don&apos;t use PinGPT to break the law, to infringe anyone&apos;s rights, to create harmful or abusive content, or to interfere with PinGPT, Pinterest or OpenAI.</p>

      <h2>No warranty</h2>
      <p>PinGPT is provided &quot;as is&quot;, without warranties of any kind. It may change, be unavailable or stop working at any time, and it may stop being offered altogether.</p>

      <h2>Limitation of liability</h2>
      <p>To the fullest extent the law allows, we are not liable for any indirect or consequential loss, or for any loss of data, arising from your use of PinGPT. Nothing in these terms limits liability that cannot be limited by law.</p>

      <h2>Privacy</h2>
      <p>Our <Link href="/privacy">privacy policy</Link> explains what information PinGPT handles and how.</p>

      <h2>Not affiliated with Pinterest</h2>
      <p>PinGPT is an independent project and is not affiliated with, endorsed by or sponsored by Pinterest. Pinterest is a trademark of Pinterest, Inc.</p>

      <h2>Changes</h2>
      <p>We may update these terms. When we do, we&apos;ll change the date at the top of this page. Continuing to use PinGPT after a change means you accept the updated terms.</p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of England and Wales.</p>

      <h2>Contact</h2>
      <p>Questions about these terms: <a href="mailto:contact@francisleigh.co.uk">contact@francisleigh.co.uk</a>.</p>
    </main>
  );
}
