<script setup>
import { computed, ref } from 'vue'
import { getOperatorAvatarUrl } from '/src/utils/arknightsResource.js'

const props = defineProps({
  job: { type: Object, required: true },
  describeOperator: { type: Function, required: true },
  selected: Boolean,
  disabled: Boolean,
})
defineEmits(['choose'])
const expanded = ref(false)
const lead = computed(() => {
  const first = props.job.operators[0] ?? props.job.groups[0]?.candidateEvaluations[0]
  return first ? props.describeOperator(first, 0) : null
})
const sections = computed(() => [
  { label: '指定干员', entries: props.job.operators },
  ...props.job.groups.map(group => ({ label: `${group.label} · 任选一名`, entries: group.candidateEvaluations })),
].filter(section => section.entries.length).map(section => ({
  label: section.label, entries: section.entries.map(props.describeOperator),
})))
const team = computed(() => [
  ...props.job.operators.map(op => op.name),
  ...props.job.groups.map(group => group.label),
].join('、') || '未标注干员')
</script>

<template>
  <article class="job" :class="{ selected }">
    <header>
      <button type="button" class="preview" :aria-expanded="expanded" @click="expanded = !expanded">
        <span class="chevron" aria-hidden="true"></span>
        <img v-if="lead?.charId" :src="getOperatorAvatarUrl(lead.charId)" :title="lead.requirementTitle"
          class="lead-avatar" alt="" loading="lazy" @error="$event.target.hidden = true">
        <span class="summary">
          <span class="headline">
            <strong :title="job.title">{{ job.title }}</strong>
            <span class="status" :class="job.issue ? 'warning-text' : 'success-text'" :title="job.issue || '干员全部达标'">
              {{ job.issue ? '需核对' : '全部达标' }}
            </span>
          </span>
          <span class="meta">
            <span>热度 {{ job.hot.toFixed(1) }}</span>
            <span>{{ job.unrated ? '暂无评分' : `好评 ${Math.round(job.rating * 100)}%` }}</span>
            <span class="team" :title="team">{{ team }}</span>
          </span>
        </span>
      </button>
      <v-btn size="small" color="primary" :variant="selected ? 'flat' : 'tonal'" :aria-pressed="selected"
        :disabled="disabled" @click="$emit('choose')">{{ selected ? '✓ 已选用' : '选用作业' }}</v-btn>
    </header>
    <div v-if="expanded" class="details">
      <div class="meta">
        <span>{{ job.author || '匿名' }} · #{{ job.id }}</span>
        <span>{{ job.uploaded?.slice(0, 10) }}</span>
        <a :href="`https://prts.plus/?op=${job.id}`" target="_blank" rel="noopener noreferrer">查看原作业 ↗</a>
      </div>
      <div class="description">{{ job.details || '作者未填写作业说明' }}</div>
      <b :class="job.issue ? 'warning-text' : 'success-text'">{{ job.issue || '干员全部达标' }}</b>
      <section v-for="(section, i) in sections" :key="i">
        <div class="label">{{ section.label }}</div>
        <div class="roster">
          <div v-for="op in section.entries" :key="op.key" class="operator">
            <img v-if="op.charId" :src="getOperatorAvatarUrl(op.charId)" loading="lazy" alt="" @error="$event.target.hidden = true">
            <div>
              <strong>{{ op.requirementTitle }}</strong>
              <span :class="op.isReady ? 'success-text' : 'warning-text'"> {{ op.ownedLabel || '练度不足' }}</span>
              <div>要求：{{ op.requirementDetail }}</div>
              <div>我的：<template v-for="(part, n) in op.ownedDetailSegments" :key="n">
                <span v-if="n"> / </span><span :class="{ 'warning-text': part.isUnmet }">{{ part.text }}</span>
              </template></div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </article>
</template>

<style scoped>
.job { padding: 0 12px; border: 1px solid var(--border); border-radius: 14px; background: rgb(var(--v-theme-surface)); overflow-wrap: anywhere; }
.job + .job { margin-top: 7px; }
.selected { border-color: rgb(var(--v-theme-primary)); box-shadow: inset 3px 0 rgb(var(--v-theme-primary)); }
header, .preview, .headline, .meta, .operator { display: flex; gap: 8px; }
header, .preview, .headline { align-items: center; }
.preview { flex: 1; min-width: 0; text-align: left; padding: 10px 0; gap: 12px; }
.chevron { width: 7px; height: 7px; flex: none; border: solid var(--muted); border-width: 0 2px 2px 0; transform: rotate(-45deg); }
.preview[aria-expanded=true] .chevron { transform: rotate(45deg); }
.lead-avatar { width: 38px; height: 38px; background: var(--soft); }
.summary { flex: 1; min-width: 0; }
.headline strong, .team { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.headline strong { font-size: 15px; }
.preview[aria-expanded=true] strong { white-space: normal; overflow-wrap: anywhere; }
.status { flex: none; font-size: 12px; }
.meta, .label { color: var(--muted); font-size: 12px; }
.preview .meta { white-space: nowrap; margin-top: 3px; }
.details { border-top: 1px solid var(--border); padding: 10px 0 14px; }
.details .meta { flex-wrap: wrap; }
a, .preview:hover strong { color: rgb(var(--v-theme-primary)); }
@media (max-width: 600px) {
  .job { padding: 0 8px; }
  .preview { gap: 7px; }
  .lead-avatar { width: 30px; height: 30px; }
  .headline strong { font-size: 14px; }
  .preview .meta span:nth-child(2) { display: none; }
}
.description { white-space: pre-line; margin: 10px 0; font-size: 13px; }
.label { margin: 8px 0 4px; }
.roster { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr)); gap: 6px; }
.operator { align-items: center; background: var(--soft); border-radius: 8px; padding: 8px; font-size: 12px; }
.operator strong { font-size: 14px; margin-right: 6px; }
img { flex: none; width: 42px; height: 42px; object-fit: cover; border-radius: 8px; }
</style>
