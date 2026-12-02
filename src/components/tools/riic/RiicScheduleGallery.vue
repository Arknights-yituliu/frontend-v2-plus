<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import gallery from "@/static/json/riic/schedule/data.json";

const props = defineProps({
  pageId: {
    type: String,
    required: true,
  },
});

const VIDEO_ANCHOR = "section-video";

const page = computed(() => gallery.pages.find((item) => item.id === props.pageId) ?? gallery.pages[0]);
const pageTitle = computed(() => `${gallery.version}${page.value.title}`);
const videoUrl = computed(() => `https://www.bilibili.com/video/${gallery.bvid}`);

const tocItems = computed(() => [
  { name: "讲解视频", anchor: VIDEO_ANCHOR },
  ...page.value.content.map((item, index) => ({
    name: item.name,
    anchor: `section-${index}`,
  })),
]);

const activeIndex = ref(0);

function scrollToSection(anchor) {
  document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

let scrollTicking = false;

function updateActiveSection() {
  const scrollPosition = window.scrollY + 180;
  let currentIndex = 0;

  tocItems.value.forEach((item, index) => {
    const element = document.getElementById(item.anchor);
    if (element && element.offsetTop <= scrollPosition) {
      currentIndex = index;
    }
  });

  activeIndex.value = currentIndex;
  scrollTicking = false;
}

function handleScroll() {
  if (scrollTicking) {
    return;
  }
  scrollTicking = true;
  requestAnimationFrame(updateActiveSection);
}

onMounted(() => {
  window.addEventListener("scroll", handleScroll, { passive: true });
  updateActiveSection();
});

onUnmounted(() => {
  window.removeEventListener("scroll", handleScroll);
});
</script>

<template>
  <div class="page-wrapper">
    <div class="main-content-area">
      <h1 class="mt-6 mb-4">{{ pageTitle }}</h1>

      <nav class="gallery-switch mb-6" aria-label="一图流页面切换">
        <template v-for="item in gallery.pages" :key="item.id">
          <v-chip v-if="item.id === page.id" color="primary" variant="flat" class="font-weight-bold">
            {{ item.title }}
          </v-chip>
          <v-chip v-else :to="item.path" variant="outlined" prepend-icon="mdi-swap-horizontal">
            {{ item.title }}
          </v-chip>
        </template>
      </nav>

      <v-card :id="VIDEO_ANCHOR" class="mx-auto mb-8 video-container" variant="outlined">
        <v-card-item>
          <v-card-title>排班表讲解视频</v-card-title>
          <v-card-subtitle class="text-wrap">{{ videoUrl }}</v-card-subtitle>
        </v-card-item>
        <v-card-actions>
          <v-btn :href="videoUrl" target="_blank" rel="noopener noreferrer" color="primary" append-icon="mdi-open-in-new"> 打开视频 </v-btn>
        </v-card-actions>
      </v-card>

      <div v-for="(item, index) in page.content" :id="`section-${index}`" :key="index" class="mx-auto content-section">
        <h2 class="mt-6 mb-2">{{ item.name }}</h2>
        <v-responsive :aspect-ratio="16 / 9">
          <v-img :src="item.imageUrl" width="100%" contain />
        </v-responsive>
      </div>
    </div>

    <aside class="toc-sidebar">
      <div class="toc-border">
        <div class="toc-header">
          <v-icon size="16" color="primary">mdi-format-list-bulleted</v-icon>
          <span class="text-body-2 font-weight-bold text-medium-emphasis">目录</span>
        </div>

        <v-list density="compact" nav class="pa-0" color="primary">
          <v-list-item
            v-for="(item, index) in tocItems"
            :key="item.anchor"
            :active="activeIndex === index"
            :href="`#${item.anchor}`"
            @click.prevent="scrollToSection(item.anchor)"
          >
            <template #prepend>
              <v-chip size="x-small" variant="tonal" label class="font-weight-bold mr-3" color="primary">
                {{ index + 1 }}
              </v-chip>
            </template>
            <v-list-item-title class="text-truncate">
              {{ item.name }}
            </v-list-item-title>
          </v-list-item>
        </v-list>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.page-wrapper {
  padding-right: 260px;
}

.main-content-area {
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 24px 48px;
}

.content-section,
.video-container {
  scroll-margin-top: 120px;
}

.gallery-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.toc-sidebar {
  position: fixed;
  top: 80px;
  right: 16px;
  width: 240px;
  max-height: calc(100dvh - 100px);
}

.toc-border {
  border-left: 2px solid rgba(var(--v-theme-primary), 0.2);
  padding-left: 16px;
  max-height: calc(100dvh - 100px);
  overflow-y: auto;
  scrollbar-width: thin;
}

.toc-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(var(--v-theme-primary), 0.15);
}

@media (width < 1280px) {
  .page-wrapper {
    padding-right: 0;
  }

  .toc-sidebar {
    display: none;
  }
}
</style>
