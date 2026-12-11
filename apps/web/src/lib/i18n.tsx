import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'hi';

const copy: Record<string, { en: string; hi: string }> = {
  'nav.jobs': { en: 'Jobs', hi: 'नौकरियाँ' },
  'nav.schools': { en: 'For schools', hi: 'स्कूलों के लिए' },
  'nav.vendors': { en: 'For vendors', hi: 'विक्रेताओं के लिए' },
  'nav.about': { en: 'About', hi: 'हमारे बारे में' },
  'nav.contact': { en: 'Contact', hi: 'संपर्क' },
  'nav.signIn': { en: 'Sign in', hi: 'साइन इन' },
  'nav.dashboard': { en: 'Dashboard', hi: 'डैशबोर्ड' },
  'nav.registerSchool': { en: 'Register your school', hi: 'अपना स्कूल जोड़ें' },
  'nav.becomeVendor': { en: 'Become a vendor', hi: 'विक्रेता बनें' },
  'nav.findJobs': { en: 'Browse jobs', hi: 'नौकरियाँ देखें' },

  'hero.eyebrow': { en: 'The school operating network', hi: 'स्कूलों का भरोसेमंद नेटवर्क' },
  'hero.titleA': { en: 'Everything your school buys.', hi: 'स्कूल की हर खरीद।' },
  'hero.titleB': { en: 'Everyone your school hires.', hi: 'स्कूल की हर भर्ती।' },
  'hero.titleB1': { en: 'Everyone', hi: 'स्कूल की' },
  'hero.titleB2': { en: 'your school hires.', hi: 'हर भर्ती।' },
  'hero.sub': {
    en: 'Compare verified vendor quotes, run procurement with accountability, and hire great educators — all on one trusted platform.',
    hi: 'प्रमाणित विक्रेताओं के कोटेशन की तुलना करें, जवाबदेही के साथ खरीदारी करें और बेहतरीन शिक्षकों की भर्ती करें — सब एक भरोसेमंद प्लेटफ़ॉर्म पर।',
  },
  'hero.ctaPrimary': { en: 'Register your school', hi: 'अपना स्कूल जोड़ें' },
  'hero.ctaSecondary': { en: 'Become a vendor', hi: 'विक्रेता बनें' },
  'hero.jobsCta': { en: 'Browse open jobs', hi: 'खुली नौकरियाँ देखें' },
  'hero.note1': { en: 'Free for schools', hi: 'स्कूलों के लिए मुफ़्त' },
  'hero.note2': { en: 'Verified schools and vendors', hi: 'प्रमाणित स्कूल और विक्रेता' },
  'hero.note3': { en: 'Every approval on record', hi: 'हर स्वीकृति रिकॉर्ड में' },
  'hero.searchRole': { en: 'Role, subject or school', hi: 'पद, विषय या स्कूल' },
  'hero.searchCity': { en: 'City', hi: 'शहर' },
  'hero.search': { en: 'Search jobs', hi: 'नौकरी खोजें' },
  'hero.popular': { en: 'Popular', hi: 'लोकप्रिय' },
  'hero.live': { en: 'Live network', hi: 'लाइव नेटवर्क' },
  'hero.openRole': { en: 'open role', hi: 'खुली नौकरी' },
  'hero.openRoles': { en: 'open roles', hi: 'खुली नौकरियाँ' },

  'trust.title': { en: 'Trusted by growing schools across India', hi: 'भारत के बढ़ते स्कूलों का भरोसा' },
  'categories.eyebrow': { en: 'One platform, every need', hi: 'एक प्लेटफ़ॉर्म, हर ज़रूरत' },
  'categories.title': { en: 'Everything a school needs, in one place.', hi: 'स्कूल की हर ज़रूरत, एक ही जगह।' },
  'categories.sub': {
    en: 'From uniforms to transport, raise one requirement and let verified vendors compete on price, quality, and delivery.',
    hi: 'यूनिफ़ॉर्म से लेकर ट्रांसपोर्ट तक, एक आवश्यकता बनाएं और प्रमाणित विक्रेताओं को कीमत, गुणवत्ता और डिलीवरी पर प्रतिस्पर्धा करने दें।',
  },
  'jobs.heroA': { en: 'Find a role where you can do your', hi: 'ऐसी नौकरी पाएँ जहाँ आप अपना' },
  'jobs.heroB': { en: 'best work.', hi: 'सर्वश्रेष्ठ काम कर सकें।' },
  'jobs.eyebrow': { en: 'Open opportunities', hi: 'खुली संभावनाएँ' },
  'jobs.title': { en: 'Great schools are hiring right now.', hi: 'बेहतरीन स्कूल अभी भर्ती कर रहे हैं।' },
  'jobs.sub': {
    en: 'Browse teaching, leadership, and school operations roles. Apply in minutes — no account required.',
    hi: 'शिक्षण, नेतृत्व और स्कूल संचालन के पद देखें। कुछ ही मिनटों में आवेदन करें — खाता बनाने की ज़रूरत नहीं।',
  },
  'jobs.all': { en: 'Browse all jobs', hi: 'सभी नौकरियाँ देखें' },
  'roles.eyebrow': { en: 'Built for both sides', hi: 'दोनों पक्षों के लिए' },
  'roles.title': { en: 'One platform. Three kinds of progress.', hi: 'एक प्लेटफ़ॉर्म। तरक्की के तीन रास्ते।' },
  'roles.school': { en: 'For schools', hi: 'स्कूलों के लिए' },
  'roles.schoolTitle': { en: 'Buy smarter. Hire with confidence.', hi: 'समझदारी से खरीदें। भरोसे के साथ भर्ती करें।' },
  'roles.vendor': { en: 'For vendors', hi: 'विक्रेताओं के लिए' },
  'roles.vendorTitle': { en: 'Reach schools that are ready to buy.', hi: 'उन स्कूलों तक पहुँचें जो खरीदने को तैयार हैं।' },
  'roles.candidate': { en: 'For job seekers', hi: 'नौकरी खोजने वालों के लिए' },
  'roles.candidateTitle': { en: 'Find a role you will love.', hi: 'अपनी पसंद की नौकरी पाएँ।' },
  'cta.title': { en: 'Give your school a better way to buy, hire, and grow.', hi: 'अपने स्कूल को खरीदने, भर्ती करने और बढ़ने का बेहतर तरीका दें।' },
  'cta.sub': { en: 'Set up in minutes. No long contracts, no hidden fees.', hi: 'मिनटों में शुरू करें। कोई लंबा अनुबंध नहीं, कोई छिपी फ़ीस नहीं।' },

  'footer.tagline': {
    en: 'The trusted bridge between schools, verified suppliers, and great teachers.',
    hi: 'स्कूलों, प्रमाणित विक्रेताओं और बेहतरीन शिक्षकों के बीच भरोसेमंद सेतु।',
  },
  'footer.platform': { en: 'Platform', hi: 'प्लेटफ़ॉर्म' },
  'footer.organisations': { en: 'For organisations', hi: 'संस्थाओं के लिए' },
  'footer.company': { en: 'Company', hi: 'कंपनी' },
  'footer.rights': { en: 'All rights reserved.', hi: 'सर्वाधिकार सुरक्षित।' },
  'footer.made': { en: 'Made for Indian schools, vendors, and educators.', hi: 'भारतीय स्कूलों, विक्रेताओं और शिक्षकों के लिए।' },
};

type LangContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
};

const LangContext = createContext<LangContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => copy[key]?.en ?? key,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const stored = localStorage.getItem('sb-lang');
      return stored === 'hi' ? 'hi' : 'en';
    } catch (e) {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('sb-lang', lang);
    } catch (e) {}
    document.documentElement.lang = lang;
  }, [lang]);

  function setLang(next: Lang) {
    setLangState(next);
  }

  function t(key: string) {
    return copy[key]?.[lang] ?? copy[key]?.en ?? key;
  }

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useI18n() {
  return useContext(LangContext);
}
