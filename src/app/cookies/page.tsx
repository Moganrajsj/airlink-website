import type { Metadata } from 'next';
import Link from 'next/link';
import ManageCookiesButton from '@/components/cookies/ManageCookiesButton';

export const metadata: Metadata = {
  title: 'Cookie Policy | Airlink Broadband',
  description: 'Cookie Policy for Airlink Broadband — what cookies we use, why we use them, and how to manage your preferences.',
  robots: { index: true, follow: true },
};

const COOKIE_INVENTORY = [
  {
    name: 'admin_session',
    category: 'Essential',
    duration: '24 hours',
    purpose: 'Authenticates signed-in Airlink Admin Console staff (HttpOnly, SameSite=Lax).',
  },
  {
    name: 'airlink_cookie_consent',
    category: 'Essential',
    duration: '180 days',
    purpose: 'Remembers your cookie consent choices so the consent banner does not reappear on every visit.',
  },
  {
    name: 'airlink_lead_done',
    category: 'Functional',
    duration: '90 days',
    purpose: 'Remembers that you already submitted a connection enquiry or support ticket so the availability popup does not interrupt you again. Stores no personal details.',
  },
  {
    name: '_ga, _ga_* (Optional)',
    category: 'Analytics',
    duration: 'Up to 13 months',
    purpose: 'Measures aggregated page traffic and site performance when Google Analytics is configured and you opt into Analytics cookies.',
  },
  {
    name: '_fbp (Optional)',
    category: 'Marketing',
    duration: '90 days',
    purpose: 'Measures Facebook/Instagram broadband campaign conversions when Meta Pixel is configured and you opt into Marketing cookies.',
  },
];

export default function CookiesPage() {
  return (
    <main className="min-h-screen bg-[#F7F8FA] pt-28 pb-16 sm:py-28 px-4 sm:px-6">
      <div className="container mx-auto max-w-3xl">
        <div className="mb-8 sm:mb-12">
          <span className="text-[#FACC15] font-black text-xs tracking-[0.3em] uppercase mb-3 sm:mb-4 block">Legal</span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#0A192F] tracking-tight mb-3 sm:mb-4">Cookie Policy</h1>
          <p className="text-[#0A192F]/55 text-xs sm:text-sm font-medium">Last updated: December 2026 · Sriram Broadband Services Pvt. Ltd.</p>
        </div>

        <div className="bg-white rounded-3xl sm:rounded-[2rem] border border-[#E5E7EB] p-5 sm:p-8 md:p-12 space-y-6 sm:space-y-8 text-sm sm:text-base text-[#0A192F]/75 leading-relaxed">

          <section>
            <h2 className="text-lg font-black text-[#0A192F] mb-3">What Are Cookies?</h2>
            <p>
              Cookies are small text files placed on your device when you visit a website. They help websites work securely, remember your choices, and prevent showing the same prompts repeatedly. Cookies cannot execute programs or deliver viruses to your device.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-[#0A192F] mb-3">Manage Your Preferences Anytime</h2>
            <p className="mb-4">
              Optional cookies (Analytics and Marketing) stay off until you explicitly opt in. You can review or change your preferences at any time below or via the <strong>Cookie Settings</strong> link in our footer.
            </p>
            <ManageCookiesButton />
          </section>

          <section>
            <h2 className="text-lg font-black text-[#0A192F] mb-3">How We Use Cookies</h2>

            <div className="space-y-4">
              <div className="bg-[#F7F8FA] rounded-xl p-5">
                <h3 className="font-black text-[#0A192F] mb-1">Essential Cookies</h3>
                <p className="text-sm">
                  Required for the website to function safely. They enable core authentication, security controls, and saving your cookie consent choice. These cannot be disabled.
                </p>
              </div>

              <div className="bg-[#F7F8FA] rounded-xl p-5">
                <h3 className="font-black text-[#0A192F] mb-1">Functional Cookies</h3>
                <p className="text-sm">
                  Remember helpful interface preferences—such as knowing you already submitted an availability enquiry, raised a support ticket, or dismissed the availability popup—so we don&apos;t trouble you with the same prompt on return visits. They contain no personal information (no name, mobile, or email).
                </p>
              </div>

              <div className="bg-[#F7F8FA] rounded-xl p-5">
                <h3 className="font-black text-[#0A192F] mb-1">Analytics &amp; Marketing Cookies (Opt-In Only)</h3>
                <p className="text-sm">
                  When configured and explicitly accepted by you, these help us understand aggregated page visits and measure broadband campaign effectiveness. They remain disabled if you select <strong>Essential Only</strong>.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-black text-[#0A192F] mb-3">Cookies Used on Airlink Broadband</h2>
            <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB]">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#0A192F] text-white text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4 font-black">Cookie</th>
                    <th className="py-3 px-4 font-black">Category</th>
                    <th className="py-3 px-4 font-black">Duration</th>
                    <th className="py-3 px-4 font-black">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {COOKIE_INVENTORY.map((cookie) => (
                    <tr key={cookie.name} className="bg-white">
                      <td className="py-3 px-4 font-mono font-bold text-[#0A192F] whitespace-nowrap">{cookie.name}</td>
                      <td className="py-3 px-4 font-bold text-[#0A192F] whitespace-nowrap">{cookie.category}</td>
                      <td className="py-3 px-4 text-[#0A192F]/70 whitespace-nowrap">{cookie.duration}</td>
                      <td className="py-3 px-4 text-[#0A192F]/75">{cookie.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-black text-[#0A192F] mb-3">Browser Controls</h2>
            <p className="mb-3">
              You can also control or delete cookies directly in your browser settings. Note that disabling essential cookies may affect login functionality.
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2 text-sm">
              <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer" className="text-[#B45309] font-semibold hover:underline">Google Chrome</a></li>
              <li><a href="https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox" target="_blank" rel="noopener noreferrer" className="text-[#B45309] font-semibold hover:underline">Mozilla Firefox</a></li>
              <li><a href="https://support.apple.com/en-in/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer" className="text-[#B45309] font-semibold hover:underline">Apple Safari</a></li>
              <li><a href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" target="_blank" rel="noopener noreferrer" className="text-[#B45309] font-semibold hover:underline">Microsoft Edge</a></li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black text-[#0A192F] mb-3">Contact</h2>
            <p>
              For questions about our cookie practices, contact us at{' '}
              <a href="mailto:info@srirambroadband.com" className="text-[#B45309] font-semibold hover:underline">info@srirambroadband.com</a>.
            </p>
          </section>
        </div>

        <div className="mt-8 flex gap-6">
          <Link href="/privacy" className="text-sm font-black text-[#0A192F]/45 hover:text-[#0A192F] transition-colors uppercase tracking-widest">Privacy Policy</Link>
          <Link href="/terms" className="text-sm font-black text-[#0A192F]/45 hover:text-[#0A192F] transition-colors uppercase tracking-widest">Terms of Service</Link>
        </div>
      </div>
    </main>
  );
}
