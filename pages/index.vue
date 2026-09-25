<script setup lang="ts">
const { t, locale } = useLocale()

const route = useRoute()
const router = useRouter()

// L'état de la liste vit dans l'URL (?page=3&category=…&q=…) : le retour
// depuis un article revient sur la même page, au même endroit.
const firstQuery = (v: unknown) => (Array.isArray(v) ? v[0] : v)
const search = ref(String(firstQuery(route.query.q) ?? ''))
const category = ref(String(firstQuery(route.query.category) ?? ''))
const page = ref(Math.max(1, Number.parseInt(String(firstQuery(route.query.page) ?? '1'), 10) || 1))

const debouncedSearch = refDebounced(search, 350)

const query = computed(() => ({
  q: debouncedSearch.value || undefined,
  category: category.value || undefined,
  page: page.value,
  pageSize: 9
}))

const { data, pending, refresh } = await useFetch('/api/articles', {
  query,
  watch: [query]
})

const { data: categoriesRaw } = await useFetch('/api/categories')

const categories = computed(() =>
  (categoriesRaw.value || []).map((c) => ({
    key: c.key,
    label: locale.value === 'ar' ? c.labelAr : c.labelFr,
    count: c.count
  }))
)

watch([search, category], () => {
  page.value = 1
})

watch(query, (q) => {
  router.replace({
    query: {
      ...(q.q ? { q: q.q } : {}),
      ...(q.category ? { category: q.category } : {}),
      ...(q.page > 1 ? { page: String(q.page) } : {})
    }
  })
})

const listTop = ref<HTMLElement | null>(null)

function goToPage(p: number) {
  page.value = p
  listTop.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const articles = computed(() => data.value?.items || [])
const pagination = computed(() => data.value?.pagination)

useHead({
  meta: [
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: 'Frangère - دليلك الإداري في فرنسا' },
    {
      property: 'og:description',
      content: 'ملخصات إدارية مترجمة وموثوقة للمقيمين في فرنسا - السكن، الصحة، العمل، الإقامة، غلاء المعيشة، والقوانين.'
    },
    { property: 'og:url', content: 'https://frangere.aaweb.fr/' }
  ],
  link: [{ rel: 'canonical', href: 'https://frangere.aaweb.fr/' }]
})
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="border-b border-line bg-paper-100">
      <div class="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16">
        <div class="flex justify-center mb-6">
          <span class="tampon tampon--immigration">{{ t.heroKicker }}</span>
        </div>
        <h1 class="font-display text-3xl sm:text-5xl font-semibold text-ink-800 leading-[1.15] max-w-3xl">
          {{ t.heroTitle }}
        </h1>
        <p class="mt-4 text-base sm:text-lg text-slate max-w-2xl leading-relaxed">
          {{ t.heroBody }}
        </p>
      </div>
    </section>

    <div ref="listTop" class="mx-auto max-w-5xl px-4 sm:px-6 py-8 flex flex-col gap-6 scroll-mt-16">
      <div class="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
        <SearchBar v-model="search" class="sm:max-w-sm w-full" />
        <CategoryFilter v-model="category" :categories="categories" />
      </div>

      <!-- Loading state -->
      <div v-if="pending" class="grid gap-5 sm:grid-cols-2">
        <div v-for="i in 4" :key="i" class="dossier-card p-6 animate-pulse h-64" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!articles.length" class="dossier-card p-10 text-center flex flex-col items-center gap-2">
        <p class="font-display text-xl text-ink-800">{{ t.noResults }}</p>
        <p class="text-sm text-slate">{{ t.noResultsHint }}</p>
      </div>

      <!-- Article grid -->
      <div v-else class="grid gap-5 sm:grid-cols-2">
        <ArticleCard v-for="article in articles" :key="article.id" :article="article" />
      </div>

      <Pagination
        v-if="pagination && pagination.totalPages > 1"
        :page="pagination.page"
        :total-pages="pagination.totalPages"
        class="pt-4"
        @update:page="goToPage"
      />
    </div>
  </div>
</template>
