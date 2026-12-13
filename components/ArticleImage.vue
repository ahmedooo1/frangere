<script setup lang="ts">
const props = defineProps<{
  articleId: string
  imageUrl?: string | null
  alt: string
  eager?: boolean
}>()

// Always load through our own /api/articles/:id/image route rather than the
// gouv.fr URL directly: official sites block cross-site embedding, which made
// images vanish. The route answers 404 when the source has no usable image,
// and the box then collapses instead of showing a broken picture.
const failed = ref(false)
const src = computed(() => `/api/articles/${encodeURIComponent(props.articleId)}/image`)
const showImage = computed(() => Boolean(props.imageUrl) && !failed.value)
watch(() => props.articleId, () => { failed.value = false })

// With SSR the browser may finish (and fail) loading the image before Vue
// hydrates, so the @error handler never fires: check once on mount.
const img = ref<HTMLImageElement | null>(null)
onMounted(() => {
  if (img.value?.complete && img.value.naturalWidth === 0) failed.value = true
})
</script>

<template>
  <div v-if="showImage" class="relative w-full aspect-video rounded-sm overflow-hidden shrink-0 bg-ink-800/5">
    <img
      ref="img"
      :src="src"
      :alt="alt"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      class="w-full h-full object-cover"
      @error="failed = true"
    />
  </div>
</template>
