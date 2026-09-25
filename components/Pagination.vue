<script setup lang="ts">
const { t } = useLocale()

const props = defineProps<{ page: number; totalPages: number }>()
const emit = defineEmits<{ 'update:page': [page: number] }>()

// Toujours au plus 7 cases : 1 … 4 5 6 … 15. Le nombre de cases reste le même
// quel que soit le nombre de pages, pour tenir sur une ligne sur mobile.
const items = computed<(number | 'gap')[]>(() => {
  const { page, totalPages: n } = props
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, 'gap', n]
  if (page >= n - 3) return [1, 'gap', n - 4, n - 3, n - 2, n - 1, n]
  return [1, 'gap', page - 1, page, page + 1, 'gap', n]
})

function go(p: number) {
  if (p >= 1 && p <= props.totalPages && p !== props.page) emit('update:page', p)
}
</script>

<template>
  <nav :aria-label="t.pagination" class="flex items-center justify-center gap-1 sm:gap-2">
    <button
      type="button"
      class="pager-btn"
      :disabled="page <= 1"
      :aria-label="t.prevPage"
      @click="go(page - 1)"
    >
      <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 rtl:-scale-x-100" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>

    <template v-for="(item, i) in items" :key="`${item}-${i}`">
      <span v-if="item === 'gap'" class="w-6 text-center font-mono text-sm text-slate" aria-hidden="true">…</span>
      <button
        v-else
        type="button"
        class="pager-btn"
        :aria-current="item === page ? 'page' : undefined"
        @click="go(item)"
      >
        {{ item }}
      </button>
    </template>

    <button
      type="button"
      class="pager-btn"
      :disabled="page >= totalPages"
      :aria-label="t.nextPage"
      @click="go(page + 1)"
    >
      <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 rtl:-scale-x-100" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
  </nav>
</template>

<style scoped>
.pager-btn {
  @apply inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full border-2 border-line px-2 font-mono text-sm text-ink-800 transition-colors;
}
.pager-btn:not(:disabled):not([aria-current]):hover {
  @apply border-ink-600;
}
.pager-btn[aria-current='page'] {
  @apply border-ink-800 bg-ink-800 text-paper-50;
}
.pager-btn:disabled {
  @apply cursor-not-allowed opacity-40;
}
</style>
