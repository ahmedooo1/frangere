export type Locale = 'ar' | 'fr'

const dict = {
  ar: {
    appName: 'فرانجير',
    tagline: 'دليلك الإداري المبسّط في فرنسا',
    searchPlaceholder: 'ابحث عن موضوع… (السكن، الصحة، الإقامة)',
    allCategories: 'الكل',
    tldr: 'ملخص سريع',
    steps: 'الخطوات العملية',
    source: 'المصدر الرسمي',
    readOriginal: 'عرض المصدر الأصلي',
    disclaimer:
      'محتوى موثق مترجم ومُلخص من المصادر الرسمية، يُحدَّث بشكل دوري.',
    noResults: 'لا توجد نتائج مطابقة لبحثك حالياً.',
    noResultsHint: 'جرّب كلمة أخرى أو غيّر التصنيف.',
    loadMore: 'عرض المزيد',
    prevPage: 'الصفحة السابقة',
    nextPage: 'الصفحة التالية',
    pagination: 'الصفحات',
    loading: 'جارٍ التحميل…',
    heroKicker: 'خدمة إخبارية إدارية',
    heroTitle: 'الإجراءات الفرنسية، بلغتك، بلا تعقيد',
    heroBody:
      'نتابع مصادر حكومية رسمية فرنسية، ونترجم ونلخّص كل تحديث يهمّ المقيمين في فرنسا: الإقامة، السكن، الصحة، العمل، غلاء المعيشة، القوانين الجديدة، والسياسة والإدارة.',
    switchLang: 'Français',
    updated: 'آخر تحديث',
    backHome: 'العودة إلى القائمة',
    usefulInfo: 'معلومات مفيدة',
    guides: 'أدلة عملية',
    share: 'مشاركة',
    madeBy: 'صُنع بواسطة',
    categories: {
      IMMIGRATION: 'الإقامة والهجرة',
      HOUSING: 'السكن',
      HEALTH: 'الصحة',
      EMPLOYMENT: 'العمل',
      COST_OF_LIVING: 'غلاء المعيشة',
      LAWS: 'القوانين والتشريعات',
      GOVERNANCE: 'السياسة والإدارة'
    } as Record<string, string>
  },
  fr: {
    appName: 'Frangère',
    tagline: 'Votre guide administratif simplifié en France',
    searchPlaceholder: 'Rechercher un sujet… (logement, santé, séjour)',
    allCategories: 'Tout',
    tldr: 'Résumé rapide',
    steps: 'Étapes à suivre',
    source: 'Source officielle',
    readOriginal: 'Voir la source originale',
    disclaimer:
      'Contenu vérifié, traduit et résumé à partir de sources officielles, mis à jour régulièrement.',
    noResults: 'Aucun résultat pour votre recherche.',
    noResultsHint: 'Essayez un autre mot-clé ou une autre catégorie.',
    loadMore: 'Voir plus',
    prevPage: 'Page précédente',
    nextPage: 'Page suivante',
    pagination: 'Pagination',
    loading: 'Chargement…',
    heroKicker: 'Veille administrative',
    heroTitle: 'Les démarches françaises, sans jargon',
    heroBody:
      'Nous suivons des sources gouvernementales officielles françaises, puis traduisons et résumons chaque mise à jour utile aux résidents en France : séjour, logement, santé, emploi, coût de la vie, nouvelles lois, et politique & administration.',
    switchLang: 'العربية',
    updated: 'Mis à jour',
    backHome: 'Retour à la liste',
    usefulInfo: 'Infos utiles',
    guides: 'Guides pratiques',
    share: 'Partager',
    madeBy: 'Créé par',
    categories: {
      IMMIGRATION: 'Immigration & Séjour',
      HOUSING: 'Logement',
      HEALTH: 'Santé',
      EMPLOYMENT: 'Emploi',
      COST_OF_LIVING: 'Coût de la vie',
      LAWS: 'Lois & réglementation',
      GOVERNANCE: 'Politique & Administration'
    } as Record<string, string>
  }
}

export function useLocale() {
  const locale = useState<Locale>('locale', () => 'ar')

  const t = computed(() => dict[locale.value])
  const dir = computed(() => (locale.value === 'ar' ? 'rtl' : 'ltr'))

  function setLocale(l: Locale) {
    locale.value = l
    if (import.meta.client) {
      localStorage.setItem('frangere-locale', l)
      document.documentElement.setAttribute('lang', l)
      document.documentElement.setAttribute('dir', l === 'ar' ? 'rtl' : 'ltr')
    }
  }

  function toggleLocale() {
    setLocale(locale.value === 'ar' ? 'fr' : 'ar')
  }

  function initLocale() {
    if (import.meta.client) {
      const saved = localStorage.getItem('frangere-locale') as Locale | null
      if (saved === 'ar' || saved === 'fr') setLocale(saved)
    }
  }

  return { locale, t, dir, setLocale, toggleLocale, initLocale }
}
