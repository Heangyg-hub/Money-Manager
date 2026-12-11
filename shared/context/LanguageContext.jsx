import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const LANG_STORAGE_KEY = 'mm_app_lang';

export const LANGUAGE_OPTIONS = [
  { id: 'en', label: 'English', shortLabel: 'English', flag: '🇺🇸' },
  { id: 'km', label: 'ភាសាខ្មែរ (Khmer)', shortLabel: 'ភាសាខ្មែរ', flag: '🇰🇭' },
];

const TRANSLATIONS = {
  en: {
    // Common & Navigation
    home: 'Home',
    hello: 'Hello',
    myProfile: 'My Profile',
    logout: 'Log out',
    cancel: 'Cancel',
    save: 'Save',
    clear: 'Clear',
    enabled: 'Enabled',
    disabled: 'Disabled',
    notSet: 'Not set',

    // Dashboard Hero & Quick Services
    availableBalance: 'AVAILABLE BALANCE',
    tapSetSalary: 'Tap here to set your salary & period',
    salary: 'SALARY',
    spent: 'SPENT',
    daily: 'DAILY',
    svcAddExpense: 'Add Expense',
    svcAccounts: 'Accounts',
    svcGoals: 'Goals',
    svcMefRate: 'Bank Rates',
    svcRule: '50/30/20',
    svcHistory: 'History',

    // Subpage titles
    subExpenses: 'Expenses',
    subBank: 'Accounts',
    subGoals: 'Saving Goals',
    subHistory: 'Financial History',
    subFormula: 'Formula Plan',
    subBalance: 'Balance',
    subAnalytics: 'Analytics',
    subExchange: 'Exchange Rates',
    subProfile: 'My Profile',

    // Profile & Settings
    personalAccount: 'Personal Account',
    administrator: 'Administrator',
    secAccount: 'ACCOUNT',
    displayName: 'Display name',
    mobileNumber: 'Mobile number',
    secBudget: 'BUDGET',
    period: 'Period',
    monthlySalary: 'Monthly salary',
    currency: 'Currency',
    secAppearance: 'APPEARANCE',
    themes: 'Themes',
    language: 'Language',
    selectLanguageTitle: 'Language',
    selectLanguageSub: 'Choose the display language for the system:',
    secSecurity: 'SECURITY',
    passcodeBiometrics: 'Passcode & Biometrics',
    secShakeAction: 'SHAKE ACTION',
    shakeAction: 'Shake Action',
    shakeActionSub: 'Choose a feature to launch when you shake your phone.',
    secPaySound: 'PAY-SOUND',
    paySoundBanner: 'PaySound will be disabled when your phone is on Do Not Disturb or Power Saving Mode.',
    enablePaySound: 'Enable PaySound',
    enablePaySoundSub: 'Stay informed about received payments with instant voice alerts.',
    paySoundQr: 'PaySound for MMKHQR',
    paySoundQrSub: 'Get voice notifications for incoming transactions to your accounts linked with MMKHQR.',
    voiceType: 'Voice Type',
    voiceTypeSub: 'Select the voice type.',
    aboutCardSub: 'About system, goals & architecture',

    // Add Expense
    addExpenseTitle: 'Add Expense',
    addExpenseSub: 'Log a new transaction',
    description: 'Description',
    descPlaceholder: 'e.g., Weekly groceries',
    amount: 'Amount',
    category: 'Category',
    date: 'Date',
    addExpenseBtn: '+ Add Expense',
    addingBtn: '⏳ Adding…',
    catNeeds: '👛 Needs (50%)',
    catWants: '🎉 Wants (30%)',
    catSavings: '🏦 Savings & Debt (20%)',
    todayHistory: "Today's Spending",
    todaySpentTotal: 'Total Spent Today',
    noTodayExpenses: 'No expenses logged today yet.',
    newGoal: 'New Goal',

    // My QR
    myQr: 'My QR',
    myQrSub: 'Use this QR code to receive money from others',
    saveImage: 'Save image',
    share: 'Share',
    xmasEdition: 'Christmas edition',
    happyHolidays: 'Happy holidays',
    khqrBankNote: 'Works with any MMKHQR banking app',

    // About System
    tabCreatorSystem: 'Creator & System',
    tabGoalsReason: 'Goals & Reason',
    whatProvides: 'What Money Manager Provides',
    techArch: 'Technology & System Architecture',
    whyBuilt: 'Why We Built Money Manager',
  },
  km: {
    // Common & Navigation
    home: 'ទំព័រដើម',
    hello: 'សួស្តី',
    myProfile: 'គណនីរបស់ខ្ញុំ',
    logout: 'ចាកចេញ',
    cancel: 'បោះបង់',
    save: 'រក្សាទុក',
    clear: 'សម្អាត',
    enabled: 'បានបើក',
    disabled: 'បានបិទ',
    notSet: 'មិនទាន់កំណត់',

    // Dashboard Hero & Quick Services
    availableBalance: 'សមតុល្យដែលអាចប្រើបាន',
    tapSetSalary: 'ចុចទីនេះដើម្បីកំណត់ប្រាក់ខែ និងរយៈពេល',
    salary: 'ប្រាក់ខែ',
    spent: 'បានចំណាយ',
    daily: 'ប្រចាំថ្ងៃ',
    svcAddExpense: 'បន្ថែមចំណាយ',
    svcAccounts: 'គណនី',
    svcGoals: 'គោលដៅ',
    svcMefRate: 'អត្រាធនាគារ',
    svcRule: '៥០/៣០/២០',
    svcHistory: 'ប្រវត្តិ',

    // Subpage titles
    subExpenses: 'ការចំណាយ',
    subBank: 'គណនីធនាគារ',
    subGoals: 'គោលដៅសន្សំ',
    subHistory: 'ប្រវត្តិហិរញ្ញវត្ថុ',
    subFormula: 'ផែនការថវិកា',
    subBalance: 'សមតុល្យ',
    subAnalytics: 'ការវិភាគ',
    subExchange: 'អត្រាប្តូរប្រាក់',
    subProfile: 'គណនីរបស់ខ្ញុំ',

    // Profile & Settings
    personalAccount: 'គណនីផ្ទាល់ខ្លួន',
    administrator: 'អ្នកគ្រប់គ្រង',
    secAccount: 'គណនី',
    displayName: 'ឈ្មោះបង្ហាញ',
    mobileNumber: 'លេខទូរស័ព្ទ',
    secBudget: 'ថវិកា',
    period: 'រយៈពេល',
    monthlySalary: 'ប្រាក់ខែប្រចាំខែ',
    currency: 'រូបិយប័ណ្ណ',
    secAppearance: 'រូបរាង',
    themes: 'ស្បែកកម្មវិធី',
    language: 'ភាសា',
    selectLanguageTitle: 'ភាសា',
    selectLanguageSub: 'ជ្រើសរើសភាសាបង្ហាញសម្រាប់ប្រព័ន្ធ៖',
    secSecurity: 'សុវត្ថិភាព',
    passcodeBiometrics: 'លេខសម្ងាត់ & ស្កេនមុខ/ម្រាមដៃ',
    secShakeAction: 'មុខងារក្រឡុកទូរស័ព្ទ',
    shakeAction: 'មុខងារក្រឡុក',
    shakeActionSub: 'ជ្រើសរើសមុខងារដើម្បីបើកភ្លាមៗពេលក្រឡុកទូរស័ព្ទ។',
    secPaySound: 'សំឡេងប្រកាសទទួលប្រាក់',
    paySoundBanner: 'PaySound នឹងត្រូវបានបិទនៅពេលទូរស័ព្ទស្ថិតក្នុងមុខងារ Do Not Disturb ឬ Power Saving Mode។',
    enablePaySound: 'បើក PaySound',
    enablePaySoundSub: 'ទទួលដំណឹងភ្លាមៗជាមួយសំឡេងប្រកាសពេលមានការទូទាត់ចូល។',
    paySoundQr: 'PaySound សម្រាប់ MMKHQR',
    paySoundQrSub: 'ទទួលការជូនដំណឹងជាសំឡេងសម្រាប់ប្រតិបត្តិការចូលតាមរយៈ MMKHQR។',
    voiceType: 'ប្រភេទសំឡេង',
    voiceTypeSub: 'ជ្រើសរើសសំឡេងប្រកាស។',
    aboutCardSub: 'អំពីប្រព័ន្ធ គោលដៅ និងស្ថាបត្យកម្ម',

    // Add Expense
    addExpenseTitle: 'បន្ថែមចំណាយ',
    addExpenseSub: 'កត់ត្រាប្រតិបត្តិការថ្មី',
    description: 'ការពិពណ៌នា',
    descPlaceholder: 'ឧ. ទិញម្ហូបប្រចាំសប្តាហ៍',
    amount: 'ចំនួនទឹកប្រាក់',
    category: 'ប្រភេទ',
    date: 'កាលបរិច្ឆេទ',
    addExpenseBtn: '+ បន្ថែមចំណាយ',
    addingBtn: '⏳ កំពុងបន្ថែម…',
    catNeeds: '👛 តម្រូវការចាំបាច់ (៥០%)',
    catWants: '🎉 ចំណង់ចំណូលចិត្ត (៣០%)',
    catSavings: '🏦 សន្សំ & បំណុល (២០%)',
    todayHistory: 'ប្រវត្តិចំណាយថ្ងៃនេះ',
    todaySpentTotal: 'ចំណាយសរុបថ្ងៃនេះ',
    noTodayExpenses: 'មិនទាន់មានការចំណាយសម្រាប់ថ្ងៃនេះទេ។',
    newGoal: 'គោលដៅថ្មី',

    // My QR
    myQr: 'QR របស់ខ្ញុំ',
    myQrSub: 'ប្រើកូដ QR នេះដើម្បីទទួលប្រាក់ពីអ្នកដទៃ',
    saveImage: 'រក្សាទុករូបភាព',
    share: 'ចែករំលែក',
    xmasEdition: 'កំណែបុណ្យណូអែល',
    happyHolidays: 'រីករាយថ្ងៃឈប់សម្រាក',
    khqrBankNote: 'ដំណើរការជាមួយកម្មវិធី MMKHQR ទាំងអស់',

    // About System
    tabCreatorSystem: 'អ្នកបង្កើត & ប្រព័ន្ធ',
    tabGoalsReason: 'គោលដៅ & មូលហេតុ',
    whatProvides: 'អ្វីដែល Money Manager ផ្តល់ជូន',
    techArch: 'បច្ចេកវិទ្យា & ស្ថាបត្យកម្មប្រព័ន្ធ',
    whyBuilt: 'មូលហេតុដែលយើងបង្កើត Money Manager',
  },
};

const LanguageContext = createContext({
  lang: 'en',
  isKhmer: false,
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => TRANSLATIONS.en[key] || key,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'km' ? 'km' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.setAttribute('data-lang', lang);
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === 'km' ? 'km' : 'en');
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'km' ? 'en' : 'km'));
  }, []);

  const t = useCallback(
    (key) => TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key,
    [lang],
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isKhmer: lang === 'km',
        setLang,
        toggleLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
