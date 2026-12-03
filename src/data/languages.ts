import type {LangCode, LanguageInfo} from '../types/translator';

export const LANGUAGES: LanguageInfo[] = [
  {
    code: 'en',
    tessCode: 'eng',
    bcp47: 'en-US',
    name: 'Inggris',
    nativeName: 'English',
    packSizeMb: 4.1,
    dir: 'ltr',
    sampleText: 'Emergency Exit — Do Not Block',
  },
  {
    code: 'id',
    tessCode: 'ind',
    bcp47: 'id-ID',
    name: 'Indonesia',
    nativeName: 'Bahasa Indonesia',
    packSizeMb: 2.3,
    dir: 'ltr',
    sampleText: 'Pintu Keluar Darurat — Dilarang Menghalangi',
  },
  {
    code: 'ja',
    tessCode: 'jpn',
    bcp47: 'ja-JP',
    name: 'Jepang',
    nativeName: '日本語',
    packSizeMb: 3.6,
    dir: 'ltr',
    sampleText: '出口・改札口',
  },
  {
    code: 'ko',
    tessCode: 'kor',
    bcp47: 'ko-KR',
    name: 'Korea',
    nativeName: '한국어',
    packSizeMb: 3.1,
    dir: 'ltr',
    sampleText: '비상구 · 출입 금지',
  },
  {
    code: 'zh',
    tessCode: 'chi_sim',
    bcp47: 'zh-CN',
    name: 'Mandarin',
    nativeName: '简体中文',
    packSizeMb: 4.9,
    dir: 'ltr',
    sampleText: '紧急出口 · 禁止吸烟',
  },
  {
    code: 'ar',
    tessCode: 'ara',
    bcp47: 'ar-SA',
    name: 'Arab',
    nativeName: 'العربية',
    packSizeMb: 2.6,
    dir: 'rtl',
    sampleText: 'مخرج طوارئ · ممنوع الدخول',
  },
  {
    code: 'es',
    tessCode: 'spa',
    bcp47: 'es-ES',
    name: 'Spanyol',
    nativeName: 'Español',
    packSizeMb: 2.5,
    dir: 'ltr',
    sampleText: 'Salida de Emergencia',
  },
  {
    code: 'fr',
    tessCode: 'fra',
    bcp47: 'fr-FR',
    name: 'Prancis',
    nativeName: 'Français',
    packSizeMb: 2.4,
    dir: 'ltr',
    sampleText: 'Sortie de Secours',
  },
  {
    code: 'de',
    tessCode: 'deu',
    bcp47: 'de-DE',
    name: 'Jerman',
    nativeName: 'Deutsch',
    packSizeMb: 2.7,
    dir: 'ltr',
    sampleText: 'Notausgang — Freihalten',
  },
];

export const LANGUAGE_MAP: Record<LangCode, LanguageInfo> = LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<LangCode, LanguageInfo>
);

export function getLanguageInfo(code: LangCode): LanguageInfo {
  return LANGUAGE_MAP[code];
}
