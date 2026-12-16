export const metadata = { title: 'Privacy policy · PinGPT' };

export default function Privacy() {
  return (
    <main className="doc">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated: 16 December 2026</p>

      <p>This policy explains what information PinGPT (&quot;we&quot;, &quot;us&quot;) handles when you use it, and why. PinGPT is a small personal project that lets you pick pins from your Pinterest boards and use them as reference images for AI image generation.</p>

      <h2>Information we access</h2>
      <ul>
        <li><strong>Your Pinterest account, with your permission.</strong> When you choose &quot;Sign in with Pinterest&quot;, Pinterest asks you to approve read-only access (the <code>user_accounts:read</code>, <code>boards:read</code> and <code>pins:read</code> permissions). PinGPT then receives an access token and can read your username, your boards and the pins on them.</li>
        <li><strong>The pins you select.</strong> The pins you add to the tray are kept in your own browser&apos;s local storage so the tray survives a page reload. They are removed when you sign out.</li>
        <li><strong>A session cookie.</strong> PinGPT sets one essential cookie to keep you signed in. We don&apos;t use advertising or analytics cookies, or any tracking.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To show you your own boards and pins so you can choose reference images.</li>
        <li>When you ask PinGPT to generate an image, the images of the pins you selected and the text you write are sent to our AI image provider, OpenAI, to create that image. OpenAI processes them under its own privacy policy and API terms.</li>
      </ul>
      <p>We use your information only to provide these features. We don&apos;t sell it, rent it, use it for advertising or share it with anyone else.</p>

      <h2>Storage and retention</h2>
      <ul>
        <li>Your Pinterest access token is held only in the server&apos;s memory while you are signed in. It is deleted when you sign out or when the server restarts, and it is never written to disk or a database.</li>
        <li>We don&apos;t store copies of your boards, pins or profile. They are read from Pinterest when you view them.</li>
      </ul>

      <h2>Your choices</h2>
      <ul>
        <li>Sign out of PinGPT at any time to delete your session and clear the tray.</li>
        <li>You can remove PinGPT&apos;s access completely in your Pinterest account settings, under the apps you&apos;ve given access to.</li>
        <li>You can contact us to ask what information we hold about you or to have it deleted.</li>
      </ul>

      <h2>Children</h2>
      <p>PinGPT is not intended for anyone under 13, or the minimum age for using Pinterest in their country.</p>

      <h2>Changes to this policy</h2>
      <p>If we change this policy, we&apos;ll update this page and the date at the top.</p>

      <h2>Contact</h2>
      <p>Questions or requests about your privacy: <a href="mailto:contact@francisleigh.co.uk">contact@francisleigh.co.uk</a>.</p>
    </main>
  );
}
