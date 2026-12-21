import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = {
  title: "Terms of Service",
  description:
    "Official Terms of Service for Guess What by WIMBF Technologies Limited.",
};

const QUICK_SECTIONS = [
  { id: "about", label: "1. About" },
  { id: "eligibility", label: "2. Who can play" },
  { id: "account", label: "3. Your account" },
  { id: "how-it-works", label: "4. How it works" },
  { id: "prizes", label: "5. Free entry & prizes" },
  { id: "paid-features", label: "6. Paid features" },
  { id: "fair-play", label: "7. Fair play" },
  { id: "live-sessions", label: "8. Live sessions" },
  { id: "content", label: "9. Content" },
  { id: "privacy-data", label: "10. Privacy & data" },
  { id: "liability", label: "11. Responsibility" },
  { id: "closing-account", label: "12. Closing account" },
  { id: "disputes", label: "13. Disputes & law" },
  { id: "changes", label: "14. Changes & contact" },
];

function SupportEmailLink() {
  return (
    <a
      href="mailto:support@guesswhat9ja.com"
      className="font-medium text-accent hover:underline"
    >
      support@guesswhat9ja.com
    </a>
  );
}

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-[#07090e] text-slate-100 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] px-4 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6 sm:space-y-8">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-5">
          <Logo size="xs" href="/dashboard" />
          <div className="flex items-center gap-2">
            <Link
              href="/privacy"
              className="inline-flex min-h-10 items-center rounded-xl border border-white/10 bg-[#0d111c] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-2 text-xs font-semibold text-accent hover:bg-accent/15 transition-colors"
            >
              Back to Game
            </Link>
          </div>
        </div>

        <article className="rounded-2xl border border-white/10 bg-[#0d111c] p-5 sm:p-10 space-y-7">
          <header className="space-y-3 border-b border-white/10 pb-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Guess What: Terms of Service
              </h1>
              <p className="text-xs text-slate-400 mt-1.5">
                Last updated: 30 November 2026 · WIMBF Technologies Limited (RC 8391677)
              </p>
            </div>

            <nav
              aria-label="Terms of Service sections"
              className="flex flex-wrap gap-1.5 pt-1"
            >
              {QUICK_SECTIONS.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-accent/40 hover:text-white transition-colors"
                >
                  {sec.label}
                </a>
              ))}
            </nav>
          </header>

          {/* 1. About these Terms */}
          <section id="about" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              1. About these Terms
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              These Terms are the agreement between you and WIMBF Technologies Limited, a company registered in Nigeria (RC 8391677) with its address at 1E Bella Residencia, Palm Spring Road, Lekki, Lagos (&quot;Guess What&quot;, &quot;we&quot;, &quot;us&quot;). They cover your use of the Guess What app and website, and any Guess What session we run live or on another platform (together, the &quot;Game&quot;).
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              By creating an account or playing, you agree to these Terms and to our{" "}
              <Link href="/privacy" className="font-medium text-accent hover:underline">
                Privacy Policy
              </Link>
              . If you do not agree, please do not use the Game.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              A session may also have its own Game Rules, such as its prize amount and closing time. If a session&apos;s Game Rules conflict with these Terms, the Game Rules win for that session only.
            </p>
          </section>

          {/* 2. Who can play */}
          <section id="eligibility" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              2. Who can play
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You can play Guess What if you meet all of these:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
              <li>You are 18 or older.</li>
              <li>You live in Nigeria and have a Nigerian phone number.</li>
              <li>You can receive prizes into a Nigerian bank account in your own name.</li>
              <li>You have not been banned from the Game before.</li>
            </ul>
            <p className="text-sm text-slate-300 leading-relaxed">
              You cannot win prizes if you are, or are closely related to, a Guess What founder, employee or contractor, or anyone who writes, reviews or approves questions or can see results before they are public. A host of a live session cannot win prizes in the sessions they host.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              If you tell us something untrue to meet these rules, we can cancel your points and prizes.
            </p>
          </section>

          {/* 3. Your account */}
          <section id="account" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              3. Your account
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You get one account, tied to one person and one phone number. You must give us true details and keep them up to date.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              You are responsible for what happens on your account, so keep your login private. Tell us at{" "}
              <SupportEmailLink /> straight away if someone else has used it.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Before we pay a prize, we may ask you to prove who you are. That can include a government issued ID and proof that the bank account is yours.
            </p>
          </section>

          {/* 4. How the Game works */}
          <section id="how-it-works" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              4. How the Game works
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Each session has one question with answer options. You pick the answer you think most other players will pick.
            </p>
            <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-300 leading-relaxed">
              <li>
                <strong className="text-white">Voting window.</strong> We set how long each question stays open, from 1 to 7 days. The closing time is shown with the question. Once it passes, votes are locked.
              </li>
              <li>
                <strong className="text-white">Points.</strong> After a question closes, we rank the options by how many players chose them. Points from 1 to 10 are then given by rank, with the most chosen option earning the highest points. Because points are set after closing, the points you see while voting are not final.
              </li>
              <li>
                <strong className="text-white">Ties.</strong> If players have the same total points, the player who answered earlier wins the tie.
              </li>
              <li>
                <strong className="text-white">Prize rounds.</strong> Sessions run Monday to Friday. Each prize round lasts two weeks. The leaderboard locks at midnight on the second Friday, Nigerian time (WAT), and prizes are paid on the Saturday after, subject to section 5.
              </li>
              <li>
                <strong className="text-white">Questions.</strong> We create questions using public trends and news, with help from automated tools. Our team reviews every question before it goes live. If a question has an error or too few votes to be fair, we may cancel it. A cancelled question gives no points to anyone.
              </li>
              <li>
                <strong className="text-white">Our records decide.</strong> Vote counts and timestamps in our system are final, unless there is a clear technical error.
              </li>
            </ol>
          </section>

          {/* 5. Free entry and prizes */}
          <section id="prizes" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              5. Free entry and prizes
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Guess What is free. You never need to pay, buy credits or spend money to play or to win. Data costs from your network provider are your own.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Prizes.</strong> The top 10 players on the leaderboard at the end of each two week round win cash prizes in Naira.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Prizes are based on what is displayed on the winners&apos; board. The prize shown for your place on the board for that round is the prize we will pay.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Claiming.</strong> We will message the winners through the app and by SMS. To claim, you must confirm your identity and your bank details within 7 days of that message.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Payment.</strong> We pay by bank transfer to an account in your name, on the Saturday after the leaderboard locks or within 3 working days after you are verified, whichever is later.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Tax.</strong> Where the law requires us to withhold tax from a prize, we deduct it before paying and tell you the amount. Any other tax on your prize is your responsibility.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Unclaimed prizes.</strong> If a prize is not claimed within 30 days, it is forfeited.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">No swaps.</strong> Prizes are cash only. They cannot be transferred, exchanged or paid to someone else.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Questions about results.</strong> If you think the leaderboard is wrong, write to{" "}
              <SupportEmailLink /> within 3 days of it locking. We will check and reply in writing.
            </p>
          </section>

          {/* 6. If we add paid features */}
          <section id="paid-features" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              6. If we add paid features
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Guess What is free today. If we ever add anything you can pay for, we will not take a payment from you until we have published updated Terms and you have accepted them. Any paid feature will show its price in Naira, what you get for it, and how refunds work before you pay.
            </p>
          </section>

          {/* 7. Fair play */}
          <section id="fair-play" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              7. Fair play
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              The Game only works if every vote is one real person&apos;s honest pick. You must not:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
              <li>Open more than one account, or sell, buy, rent or share an account.</li>
              <li>Use bots, scripts or any tool that votes for you.</li>
              <li>Team up with others to push an answer to the top, inside or outside the Game.</li>
              <li>Hide where you are, for example with a VPN, to get around the Nigeria rule.</li>
              <li>Use a bug or weakness in the Game instead of reporting it to us.</li>
              <li>Harass other players or hosts, or post anything unlawful.</li>
            </ul>
            <p className="text-sm text-slate-300 leading-relaxed">
              We watch for this kind of activity. If we find it, we may remove votes, cancel points, disqualify you from a round, withhold a prize, or close your account. Our team decides, and you can ask us to look again by writing to{" "}
              <SupportEmailLink /> within 7 days. Where the law requires, we may report serious cases to the authorities.
            </p>
          </section>

          {/* 8. Live sessions and hosts */}
          <section id="live-sessions" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              8. Live sessions and hosts
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Some sessions may be run live by a host. Hosts are independent. They do not work for Guess What, and they cannot change the rules, the results or the prizes. Guess What pays all prizes, not the hosts.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              We never ask you to pay to win or to claim a prize. Anyone who does is not acting for us. Please report them at{" "}
              <SupportEmailLink />.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              When you join a live session, your username and your answers may be shown on the stream, and the session may be recorded and shared. Your use of the platform carrying the live session is also covered by that platform&apos;s own terms. A host&apos;s opinions are their own, and we do not endorse them.
            </p>
          </section>

          {/* 9. Questions and content */}
          <section id="content" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              9. Questions and content
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Questions are built from public information such as news, sport and trending topics. Answer options are written for the Game. They are not facts, advice or opinion polls, and results show only what Guess What players chose.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              We aim to keep questions respectful and do not publish questions that target people because of their ethnicity, religion, health or similar traits.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Some questions may be about products, brands or services. If a business has asked for or paid for a question, we will say so.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Your username, profile picture and any comments you post must be yours to share and must not break the law or these Terms. You allow us to display them inside the Game and in our live sessions and promotions. We may remove content at any time. The Game, its name, logo and software belong to us.
            </p>
          </section>

          {/* 10. Privacy and your data */}
          <section id="privacy-data" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              10. Privacy and your data
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              We handle your personal data under the Nigeria Data Protection Act 2023. Our{" "}
              <Link href="/privacy" className="font-medium text-accent hover:underline">
                Privacy Policy
              </Link>{" "}
              has the full detail. In short:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-300 leading-relaxed">
              <li>
                <strong className="text-white">What we collect:</strong> your name, phone number, bank details for prizes, your answers and the time you gave them, and device and approximate location data.
              </li>
              <li>
                <strong className="text-white">Why:</strong> to run the Game, check you are in Nigeria, pay prizes, stop cheating and meet legal duties.
              </li>
              <li>
                <strong className="text-white">Who sees it:</strong> payment and hosting providers who work for us, the platform carrying a live session you join, and the authorities where the law requires. We never sell or share your individual answers or anything that identifies you.
              </li>
              <li>
                <strong className="text-white">Your rights:</strong> you can ask to see, correct or delete your data, object to how we use it, or withdraw your consent. Write to{" "}
                <SupportEmailLink />.
              </li>
            </ul>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Insights for businesses.</strong> We may combine the answers of many players into anonymous summaries, such as which option most players picked, and share or sell those summaries to businesses, brands and researchers. A summary never shows who you are, and we never give anyone your individual answers. When you sign up, we ask for your consent to this separately from accepting these Terms. You can withdraw at any time by writing to{" "}
              <SupportEmailLink />.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Guess What is for adults only. The Act treats anyone under 18 as a child, and we close accounts we find belong to someone under 18.
            </p>
          </section>

          {/* 11. Limits of our responsibility */}
          <section id="liability" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              11. Limits of our responsibility
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              We work to keep the Game running, but we cannot promise it will always be available or error free. We are not responsible for delays or losses caused by your network, your phone, the platforms you use or other services we do not control.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              To the extent the law allows, we are not liable for indirect losses or lost opportunities.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              Nothing in these Terms limits any right or liability that the law does not allow us to limit. That includes your consumer rights, and our duty to pay prizes you have properly won.
            </p>
          </section>

          {/* 12. Suspending or closing an account */}
          <section id="closing-account" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              12. Suspending or closing an account
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You can close your account at any time from the app or by writing to{" "}
              <SupportEmailLink />.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              We can suspend or close an account if you break these Terms or the law, or if we must do so for security. A prize you properly won before that point is still paid, unless you won it through the breach.
            </p>
          </section>

          {/* 13. Complaints, disputes and governing law */}
          <section id="disputes" className="scroll-mt-6 space-y-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              13. Complaints, disputes and governing law
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              If something goes wrong, write to <SupportEmailLink /> first. We will reply within 10 working days.
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              These Terms are governed by the laws of the Federal Republic of Nigeria and of Enugu State. If we cannot settle a dispute together, the courts of Enugu State can hear it. Nothing here takes away rights you have under Nigerian consumer law.
            </p>
          </section>

          {/* 14. Changes and contact */}
          <section id="changes" className="scroll-mt-6 space-y-2.5 border-t border-white/10 pt-6">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              14. Changes and contact
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              We may update these Terms. For changes that affect your prizes or how the Game works, we will tell you in the app at least 14 days before they start. If you keep playing after that, you accept the new Terms. If you do not agree, you can close your account.
            </p>
            <p className="text-xs text-slate-400">
              Last updated: 30 November 2026
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">Contact:</strong> WIMBF Technologies Limited, 1E Bella Residencia, Palm Spring Road, Lekki, Lagos,{" "}
              <SupportEmailLink />
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
