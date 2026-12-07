// Home: the hero with the main action and an example, how it works, and what
// is saved on this device.
import { StarPattern, Skyline } from "@/components/Decor";
import { HOW_STEPS, SPEC_COPY } from "@/components/flow-copy";
import form from "@/components/form.module.css";
import { HomeActions } from "@/components/HomeActions";
import home from "@/components/home.module.css";
import { HomeStatus } from "@/components/HomeStatus";
import { ReminderBanner } from "@/components/ReminderBanner";
import { SCHOLAR_REVIEW_LINE } from "@/components/review-note";
import { CheckIcon } from "@/components/Icons";
import { RuleLink } from "@/components/RuleLink";
import { SampleCard } from "@/components/SampleCard";

const POINTS = [
  "Every rule links to its source",
  "No sign-up, no account",
  "Your zakat date and reminders in one place",
];

const HOW = ["Enter your date", "Tick what you own", "Read your result"];

export default function Home() {
  return (
    <div className={home.home} data-full>
      <ReminderBanner frame={`page-width ${home.reminder}`} />
      <section className={home.hero} aria-labelledby="home-title">
        <StarPattern moving />
        <div className={`page-width ${home.heroInner}`}>
          <div className={home.intro}>
            <h1 id="home-title" className={home.title}>
              Work out your zakat. See the rule behind every number.
            </h1>
            <p className={home.lead}>
              Hanafi rules for Pakistan. Gold and silver prices fill in for you, and what you type
              stays on this device.
            </p>
            <HomeActions />
            <ul className={home.points}>
              {POINTS.map((point) => (
                <li key={point}>
                  <span className={home.check}>
                    <CheckIcon />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <SampleCard />
        </div>
        <Skyline />
      </section>

      <div className={`page-width ${home.below}`}>
        <section aria-labelledby="how-title">
          <h2 id="how-title" className={home.heading}>
            How it works
          </h2>
          <ol className={home.how}>
            {HOW.map((step, index) => (
              <li key={step} className={home.howCard}>
                <span className={home.howNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <details className={form.why}>
            <summary>{SPEC_COPY["home.howto"]}</summary>
            <ol>
              {HOW_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p>
              <RuleLink id="7" />
            </p>
          </details>
        </section>

        <HomeStatus />

        <p className={home.review}>{SCHOLAR_REVIEW_LINE}</p>
      </div>
    </div>
  );
}
