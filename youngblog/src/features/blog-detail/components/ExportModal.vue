<template>
  <Teleport to="body">
    <Transition name="settings-modal-transition">
      <div v-if="isOpen" id="exportModal" class="settings-modal export-modal" @click.self="close">
        <div
          ref="cardRef"
          class="settings-modal-card export-modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
          tabindex="-1"
        >
          <span class="settings-grip" aria-hidden="true"></span>

          <header class="settings-head">
            <span class="settings-head__badge" aria-hidden="true">
              <i class="fas fa-file-export"></i>
            </span>
            <div class="settings-head__text">
              <p class="settings-head__eyebrow">
                {{ i18n.t('export_modal_eyebrow') }}
              </p>
              <h2 id="export-modal-title" class="settings-head__title">
                {{ i18n.t('export_modal_title') }}
              </h2>
            </div>
            <button
              id="exportModalClose"
              class="settings-modal-close"
              type="button"
              :aria-label="i18n.t('export_modal_close')"
              @click="close"
            >
              <i class="fas fa-times" aria-hidden="true"></i>
            </button>
          </header>

          <div class="settings-modal-content export-modal-content">
            <section id="export-section" class="settings-section active export-section">
              <div class="export-option-group">
                <header class="settings-section__head">
                  <h3>{{ i18n.t('export_method_label') }}</h3>
                </header>
                <div
                  class="export-option-list"
                  role="radiogroup"
                  :aria-label="i18n.t('export_method_radiogroup')"
                >
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exportMethod === 'download' }"
                  >
                    <input
                      type="radio"
                      name="export-method"
                      value="download"
                      v-model="exportMethod"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <i class="fas fa-download" aria-hidden="true"></i>
                    <span class="settings-option__label">
                      {{ i18n.t('export_method_download') }}
                    </span>
                  </label>
                  <label class="settings-option" :class="{ 'is-checked': exportMethod === 'copy' }">
                    <input type="radio" name="export-method" value="copy" v-model="exportMethod" />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <i class="fas fa-copy" aria-hidden="true"></i>
                    <span class="settings-option__label">
                      {{ i18n.t('export_method_copy') }}
                    </span>
                  </label>
                </div>
              </div>

              <div class="export-option-group">
                <header class="settings-section__head">
                  <h3>{{ i18n.t('export_exercise_label') }}</h3>
                </header>
                <div
                  class="export-option-list"
                  role="radiogroup"
                  :aria-label="i18n.t('export_exercise_radiogroup')"
                >
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exerciseMode === 'exclude' }"
                  >
                    <input
                      type="radio"
                      name="exercise-mode"
                      value="exclude"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('export_exercise_exclude') }}
                    </span>
                  </label>
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exerciseMode === 'normal' }"
                  >
                    <input
                      type="radio"
                      name="exercise-mode"
                      value="normal"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('export_exercise_normal') }}
                    </span>
                  </label>
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exerciseMode === 'source' }"
                  >
                    <input
                      type="radio"
                      name="exercise-mode"
                      value="source"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('export_exercise_source') }}
                    </span>
                  </label>
                </div>
              </div>

              <div class="export-actions">
                <button
                  id="exportModalConfirm"
                  class="settings-primary-btn"
                  type="button"
                  @click="handleExport"
                >
                  <i :class="exportIconClass" aria-hidden="true"></i>
                  <span>{{ exportButtonText }}</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18nStore } from '@/shared/stores/i18nStore'

const props = defineProps({
  markdownContent: {
    type: String,
    default: '',
  },
  mdSourcePath: {
    type: String,
    default: '',
  },
  articleTitle: {
    type: String,
    default: 'post',
  },
})

const emit = defineEmits(['export-done', 'export-error'])

const i18n = useI18nStore()
const isOpen = ref(false)
const cardRef = ref(null)
const exportMethod = ref('download')
const exerciseMode = ref('normal')
const exportButtonText = ref(i18n.get('export_confirm'))
const exportIconClass = ref('fas fa-file-export')

// 导出相关工具函数
function stripFrontMatter(md) {
  if (!md) return md
  const s = md.trimStart()
  if (s.startsWith('---')) {
    const idx = s.indexOf('\n---', 3)
    if (idx !== -1) return s.slice(idx + 4).replace(/^\n+/, '')
  }
  return md
}

function normalizeExerciseMarkers(md) {
  if (!md) return md
  let normalized = md
    .replace(/\[task\]/gi, i18n.get('export_task_prefix'))
    .replace(/\[answer\]/gi, i18n.get('export_answer_prefix'))
    .replace(/\[analysis\]/gi, i18n.get('export_analysis_prefix'))
  normalized = normalized.replace(/\[(?:\\|\/)?(?:task|answer|analysis|question|options)\]/gi, '')
  return normalized
}

function removeExerciseBlocks(md) {
  if (!md) return md
  let cleaned = md
    .replace(/\[task\][\s\S]*?\[\\task\]/gi, '')
    .replace(/\[(answer|analysis|question|options)\][\s\S]*?\[\\\1\]/gi, '')
    .replace(/^\s*\[(?:\\|\/)?(?:task|answer|analysis|question|options)\]\s*$/gim, '')
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n')
  return cleaned.trim()
}

function getExportMarkdownContent(mode) {
  const raw = props.markdownContent || ''
  if (!raw) return ''

  if (mode === 'source') {
    return raw
  }

  const clean = stripFrontMatter(raw)

  if (mode === 'exclude') {
    return normalizeExerciseMarkers(removeExerciseBlocks(clean))
  }

  return normalizeExerciseMarkers(clean)
}

function getSourceFilename(titleFallback) {
  try {
    const sourcePath = (props.mdSourcePath || '').toString().replace(/\\/g, '/')
    const sourceName = sourcePath.split('/').pop()
    if (sourceName && /\.md$/i.test(sourceName)) return sourceName
  } catch {
    // ignore
  }
  return titleFallback + '.md'
}

function downloadMarkdown(content, mode) {
  try {
    const clean = String(content || '')
    if (!clean.trim()) return false
    const title = props.articleTitle || 'post'
    const safeTitle = title.replace(/[^a-z0-9\u4e00-\u9fa5_-]/gi, '_') || 'post'
    const filename = mode === 'source' ? getSourceFilename(safeTitle) : safeTitle + '.md'
    const blob = new Blob([clean], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return true
  } catch (e) {
    console.error('export markdown failed', e)
    return false
  }
}

async function copyMarkdown(content) {
  const clean = String(content || '')
  if (!clean) return false
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(clean)
    return true
  }

  const ta = document.createElement('textarea')
  ta.value = clean
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  ta.style.pointerEvents = 'none'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  let copied
  try {
    copied = document.execCommand('copy')
  } finally {
    ta.remove()
  }
  return copied
}

function showActionResult(message, isSuccess = true) {
  exportButtonText.value = message
  exportIconClass.value = isSuccess ? 'fas fa-check' : 'fas fa-circle-exclamation'
  setTimeout(() => {
    exportButtonText.value = i18n.get('export_confirm')
    exportIconClass.value = 'fas fa-file-export'
  }, 1200)
}

async function handleExport() {
  const content = getExportMarkdownContent(exerciseMode.value)

  if (!content || !String(content).trim()) {
    const emptyText = i18n.get('export_no_content')
    showActionResult(emptyText, false)
    emit('export-error', new Error('No content to export'))
    return
  }

  if (exportMethod.value === 'download') {
    const ok = downloadMarkdown(content, exerciseMode.value)
    if (ok) {
      const doneText = i18n.get('export_done_download')
      showActionResult(doneText, true)
      emit('export-done', { method: 'download', exerciseMode: exerciseMode.value })
      setTimeout(close, 220)
    }
    return
  }

  let copied
  let msg
  try {
    copied = await copyMarkdown(content)
    msg = copied ? i18n.get('export_done_copy') : i18n.get('export_copy_failed')
  } catch (err) {
    console.error('copy markdown failed', err)
    copied = false
    msg = i18n.get('export_copy_failed')
  }
  showActionResult(msg, copied)
  if (copied) {
    emit('export-done', { method: 'copy', exerciseMode: exerciseMode.value })
    setTimeout(close, 220)
  }
}

async function open() {
  isOpen.value = true
  // 重置按钮文本与图标
  exportButtonText.value = i18n.get('export_confirm')
  exportIconClass.value = 'fas fa-file-export'
  document.body.classList.add('export-modal-open')
  await nextTick()
  cardRef.value?.focus({ preventScroll: true })
}

function close() {
  isOpen.value = false
  document.body.classList.remove('export-modal-open')
}

function onKeyDown(e) {
  if (e.key === 'Escape' && isOpen.value) {
    close()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown)
  document.body.classList.remove('export-modal-open')
})

defineExpose({ open, close })
</script>

<style>
/* ==================================================
   导出弹窗：外壳与选项样式来自 assets/styles/modal.css，
   这里只保留导出内容的排版
   ================================================== */

.settings-modal-card.export-modal-card {
  width: min(620px, calc(100vw - 28px));
  min-height: 0;
  max-height: min(82vh, 700px);
}

.settings-modal-content.export-modal-content {
  display: block;
  min-height: 0;
}

.settings-section.export-section {
  position: relative;
}

.settings-section.export-section .settings-section__head {
  margin-bottom: 0.15rem;
}

.export-option-group + .export-option-group {
  margin-top: 1.1rem;
}

.export-option-list {
  display: grid;
  gap: 8px;
}

.export-actions {
  margin-top: 1.25rem;
  display: flex;
  justify-content: flex-end;
}

/* 响应式适配 */
@media (max-width: 720px) {
  .settings-modal-card.export-modal-card {
    width: 100%;
    max-height: min(92vh, 44rem);
  }

  .export-actions {
    justify-content: stretch;
  }

  .export-actions .settings-primary-btn {
    width: 100%;
  }
}
</style>
