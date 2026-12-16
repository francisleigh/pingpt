import Link from 'next/link';

export default function Home() {
  return (
    <main>
      <section className="hero">
        <h1>From saved pins to a new design, in one step.</h1>
        <p className="lede">PinGPT is a small personal tool for redesigning a home. Pick the pins you&apos;ve saved for a room, and PinGPT sends them as reference images to an AI image model, with a prompt that tells it how to use them.</p>
        <Link className="button" href="/app">Open PinGPT</Link>
      </section>

      <section>
        <h2>What PinGPT does</h2>
        <ol className="steps">
          <li><strong>Sign in with Pinterest.</strong> PinGPT uses Pinterest&apos;s official sign-in and API, with read-only access to your boards and pins.</li>
          <li><strong>Pick your pins.</strong> Browse your boards and click the pins you want as references. They collect in a tray.</li>
          <li><strong>Generate.</strong> PinGPT sends the selected images, your request and a built-in prompt to the image model, and shows you the result.</li>
        </ol>
      </section>

      <section>
        <h2>What it doesn&apos;t do</h2>
        <ul>
          <li>It never posts, edits or deletes anything on your Pinterest account.</li>
          <li>It doesn&apos;t keep copies of your boards or pins, and it doesn&apos;t sell or share your data.</li>
          <li>It only reads Pinterest through the official API, never by scraping pinterest.com.</li>
        </ul>
      </section>
    </main>
  );
}
