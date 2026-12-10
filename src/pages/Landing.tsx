import { FORM_URL } from "../lib/config.ts";
import { Santa } from "../components/Santa.tsx";
import { Snow } from "../components/Snow.tsx";

export function Landing() {
  return (
    <div className="stack stack--loose">
    <div className="split">
      <div className="stack stack--loose" style={{ justifyContent: "center" }}>
        <div className="stack">
          <p className="eyebrow">Accordion India · Secret Santa</p>
          <h1>
            Secret Santa,<br />
            <span className="accent">within your team.</span>
          </h1>
          <p className="lede">
            Matched with someone from your own team. Only you can open your match, using your own private key.
          </p>
        </div>
        <div className="row">
          <a className="btn btn--primary" href="#/key">
            Create my key
          </a>
          {FORM_URL && (
            <a className="btn" href={FORM_URL} target="_blank" rel="noreferrer">
              Fill the form
            </a>
          )}
          <a className="btn" href="#/reveal">
            Reveal my match
          </a>
        </div>
      </div>
      <div className="panel-dark panel-dark--centered" aria-hidden="false">
        <Snow />
        <Santa size={300} />
      </div>
    </div>
    <section className="steps-row" aria-label="How it works">
      <div className="step-card"><span className="n">01</span><h3>Create your key</h3><p className="small">Answer one question. You get a private key to save.</p></div>
      <div className="step-card"><span className="n">02</span><h3>Fill the form</h3><p className="small">It opens with your key code filled in. Add up to three gift ideas.</p></div>
      <div className="step-card"><span className="n">03</span><h3>Reveal day</h3><p className="small">Enter your email and private key to unwrap your match.</p></div>
    </section>
    </div>
  );
}
