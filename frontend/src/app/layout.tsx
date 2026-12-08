import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Cairo, Outfit } from "next/font/google";
import "./globals.css";
import { GamificationInitializer } from "@/components/gamification/GamificationInitializer";
import { GamificationHost } from "@/modules/gamification/ui/GamificationHost";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5EFE1" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0F14" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://bsumath.bond"),
  title: "منصة المنهج | كلية التربية جامعة بني سويف — شعبة رياضيات",
  description:
    "المنصة الأكاديمية المجانية بالذكاء الاصطناعي لطلاب كلية التربية جامعة بني سويف (شعبة رياضيات — الفرق الأولى حتى الرابعة): ملخصات ذكية، صوت وفيديو، كويزات، ووضع الفاينال.",
  alternates: {
    canonical: "/",
    types: {
      "text/markdown": "https://bsumath.bond/llms.txt",
    },
  },
  openGraph: {
    type: "website",
    siteName: "منصة المنهج — تربية رياضيات بني سويف",
    locale: "ar_EG",
    url: "https://bsumath.bond",
    title: "منصة المنهج | كلية التربية جامعة بني سويف — شعبة رياضيات",
    description:
      "ملخصات ذكية، كويزات، فلاش كاردز، ووضع الفاينال التفاعلي لطلاب كلية التربية جامعة بني سويف (الفرق الأولى حتى الرابعة).",
    images: [
      {
        url: "/og-card.png",
        width: 1200,
        height: 630,
        alt: "منصة المنهج — كلية التربية جامعة بني سويف شعبة رياضيات",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "منصة المنهج | تربية رياضيات جامعة بني سويف",
    description:
      "ملخصات ذكية، كويزات، ووضع الفاينال التفاعلي لطلاب كلية التربية جامعة بني سويف.",
    images: ["/og-card.png"],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "منصة المنهج",
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/icons/icon-192.png",
  },
};

const SCHEMA_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://bsumath.bond/#website",
      url: "https://bsumath.bond/",
      name: "منصة المنهج — كلية التربية جامعة بني سويف",
      inLanguage: "ar-EG",
      description:
        "المنصة الأكاديمية المجانية بالذكاء الاصطناعي لطلاب كلية التربية جامعة بني سويف (شعبة رياضيات — الفرق الأولى حتى الرابعة).",
    },
    {
      "@type": "EducationalOrganization",
      "@id": "https://bsumath.bond/#org",
      name: "منصة المنهج — شعبة رياضيات كلية التربية جامعة بني سويف",
      url: "https://bsumath.bond/",
    },
    {
      "@type": "ItemList",
      name: "المقررات المتاحة حالياً (الفرقة الثانية — الترم الأول)",
      itemListElement: [
        { "@type": "ListItem", position: 1, item: { "@type": "Course", name: "تكنولوجيا التعليم والتحول الرقمي", url: "https://bsumath.bond/finals/subject?id=5" } },
        { "@type": "ListItem", position: 2, item: { "@type": "Course", name: "تدريس مصغر (١)", url: "https://bsumath.bond/finals/subject?id=3" } },
        { "@type": "ListItem", position: 3, item: { "@type": "Course", name: "التعليم وريادة الأعمال", url: "https://bsumath.bond/finals/subject?id=4" } },
        { "@type": "ListItem", position: 4, item: { "@type": "Course", name: "إدارة المعرفة", url: "https://bsumath.bond/finals/subject?id=1" } },
        { "@type": "ListItem", position: 5, item: { "@type": "Course", name: "ديناميكا (٢)", url: "https://bsumath.bond/finals/subject?id=6" } },
        { "@type": "ListItem", position: 6, item: { "@type": "Course", name: "مقدمة في نظرية العدد والمنطق", url: "https://bsumath.bond/finals/subject?id=10" } },
        { "@type": "ListItem", position: 7, item: { "@type": "Course", name: "استاتيكا (٢) — التحليل الاتجاهي", url: "https://bsumath.bond/finals/subject?id=2" } },
        { "@type": "ListItem", position: 8, item: { "@type": "Course", name: "المعادلات التفاضلية", url: "https://bsumath.bond/finals/subject?id=9" } },
        { "@type": "ListItem", position: 9, item: { "@type": "Course", name: "فلسفة وتاريخ الرياضيات", url: "https://bsumath.bond/finals/subject?id=7" } },
        { "@type": "ListItem", position: 10, item: { "@type": "Course", name: "كهربية ومغناطيسية وتيار متردد", url: "https://bsumath.bond/finals/subject?id=8" } },
        { "@type": "ListItem", position: 11, item: { "@type": "Course", name: "الهندسة التفاضلية", url: "https://bsumath.bond/finals/subject?id=11" } },
      ],
    },
  ],
};

// Set to false (or revert this commit) to restore the portal immediately.
const SITE_PAUSED = true;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (SITE_PAUSED) {
    return (
      <html lang="ar" dir="rtl" className={`${cairo.variable} ${outfit.variable}`} suppressHydrationWarning>
        <body className="min-h-screen antialiased flex items-center justify-center p-6 bg-[#0B0F14] text-[#F1F5F9]">
          <main className="w-full max-w-md rounded-3xl border border-white/10 bg-[#131A22] p-8 text-center shadow-2xl space-y-4">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-2xl">
              ⏸️
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              المنصة متوقفة مؤقتًا
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              تم إيقاف المنصة مؤقتًا في الوقت الحالي. سيتم الإعلان في حال إعادة التشغيل.
            </p>
          </main>
        </body>
      </html>
    );
  }

  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${outfit.variable} overflow-x-clip max-w-[100vw]`} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SCHEMA_JSON_LD) }}
        />
        <script
          id="theme-initializer"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var persona = localStorage.getItem('bsu_portal_persona') || 'boys';
                  if (persona !== 'boys' && persona !== 'girls') persona = 'boys';
                  var mode = localStorage.getItem('bsu_portal_mode');
                  if (!mode) {
                    var oldTheme = localStorage.getItem('bsu_math_theme');
                    mode = oldTheme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
                  }
                  if (mode !== 'dark' && mode !== 'light') mode = 'light';
                  document.documentElement.setAttribute('data-persona', persona);
                  document.documentElement.setAttribute('data-mode', mode);
                  if (mode === 'dark') {
                    document.documentElement.classList.add('dark');
                    document.documentElement.classList.remove('light');
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.classList.add('light');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen antialiased transition-colors duration-200 overflow-x-clip max-w-[100vw] w-full math-notebook-grid" suppressHydrationWarning>
        <GamificationInitializer />
        <GamificationHost />
        {children}
        <noscript>
          <section dir="rtl" style={{ padding: "24px", maxWidth: "720px", margin: "0 auto" }}>
            <h1>منصة المنهج — كلية التربية جامعة بني سويف (شعبة رياضيات)</h1>
            <p>
              منصة أكاديمية مجانية بالذكاء الاصطناعي لطلاب كلية التربية جامعة بني سويف (الفرق الأولى حتى الرابعة — ترمين لكل فرقة).
              متاح حالياً مقررات الفرقة الثانية (الترم الأول) مع وضع الفاينال التفاعلي على{" "}
              <a href="https://bsumath.bond/finals">bsumath.bond/finals</a> وملخص{" "}
              <a href="https://bsumath.bond/llms.txt">llms.txt</a>.
            </p>
          </section>
        </noscript>
        <Script
          id="microsoft-clarity"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "zp9tqqbj9r");
            `,
          }}
        />
      </body>
    </html>
  );
}
