<template>
  <Teleport to="body">
    <Transition name="settings-modal-transition">
      <div v-if="isOpen" id="displayModal" class="settings-modal display-modal" @click.self="close">
        <div
          ref="cardRef"
          class="settings-modal-card display-modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="display-modal-title"
          tabindex="-1"
        >
          <span class="settings-grip" aria-hidden="true"></span>

          <header class="settings-head">
            <span class="settings-head__badge" aria-hidden="true">
              <i class="fas fa-eye"></i>
            </span>
            <div class="settings-head__text">
              <p class="settings-head__eyebrow">
                {{ i18n.t('display_modal_eyebrow') }}
              </p>
              <h2 id="display-modal-title" class="settings-head__title">
                {{ i18n.t('display_modal_title') }}
              </h2>
            </div>
            <button
              class="settings-modal-close"
              type="button"
              :aria-label="i18n.t('display_modal_close')"
              @click="close"
            >
              <i class="fas fa-times" aria-hidden="true"></i>
            </button>
          </header>

          <div class="settings-modal-content display-modal-content">
            <section class="settings-section active display-section">
              <div class="display-option-group">
                <header class="settings-section__head">
                  <h3>{{ i18n.t('display_exercise_label') }}</h3>
                </header>
                <div
                  class="display-option-list"
                  role="radiogroup"
                  :aria-label="i18n.t('display_exercise_radiogroup')"
                >
                  <label class="settings-option" :class="{ 'is-checked': exerciseMode === 'hide' }">
                    <input
                      type="radio"
                      name="display-exercise"
                      value="hide"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_exercise_hide') }}
                    </span>
                  </label>
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exerciseMode === 'collapse' }"
                  >
                    <input
                      type="radio"
                      name="display-exercise"
                      value="collapse"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_exercise_collapse') }}
                    </span>
                  </label>
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exerciseMode === 'practice' }"
                  >
                    <input
                      type="radio"
                      name="display-exercise"
                      value="practice"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_exercise_practice') }}
                    </span>
                  </label>
                  <label
                    class="settings-option"
                    :class="{ 'is-checked': exerciseMode === 'expand' }"
                  >
                    <input
                      type="radio"
                      name="display-exercise"
                      value="expand"
                      v-model="exerciseMode"
                    />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_exercise_expand') }}
                    </span>
                  </label>
                </div>
              </div>

              <div class="display-option-group">
                <header class="settings-section__head">
                  <h3>{{ i18n.t('display_code_label') }}</h3>
                </header>
                <div
                  class="display-option-list"
                  role="radiogroup"
                  :aria-label="i18n.t('display_code_radiogroup')"
                >
                  <label class="settings-option" :class="{ 'is-checked': codeMode === 'peek' }">
                    <input type="radio" name="display-code" value="peek" v-model="codeMode" />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_code_peek') }}
                    </span>
                  </label>
                  <label class="settings-option" :class="{ 'is-checked': codeMode === 'expand' }">
                    <input type="radio" name="display-code" value="expand" v-model="codeMode" />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_code_expand') }}
                    </span>
                  </label>
                  <label class="settings-option" :class="{ 'is-checked': codeMode === 'collapse' }">
                    <input type="radio" name="display-code" value="collapse" v-model="codeMode" />
                    <span class="settings-option__dot" aria-hidden="true"></span>
                    <span class="settings-option__label">
                      {{ i18n.t('display_code_collapse') }}
                    </span>
                  </label>
                </div>
              </div>

              <div class="display-actions">
                <button class="display-reset-btn" type="button" @click="resetDefaults">
                  <i class="fas fa-rotate-left" aria-hidden="true"></i>
                  <span>{{ i18n.t('display_reset') }}</span>
                </button>
                <button class="settings-primary-btn" type="button" @click="apply">
                  <i :class="displayIconClass" aria-hidden="true"></i>
                  <span>{{ displayButtonText }}</span>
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
import { useSettingsStore } from '@/shared/stores/settingsStore'

const i18n = useI18nStore()
const settings = useSettingsStore()
const isOpen = ref(false)
const cardRef = ref(null)
const exerciseMode = ref(settings.exerciseMode)
const codeMode = ref(settings.codeMode)
const displayButtonText = ref(i18n.get('display_apply'))
const displayIconClass = ref('fas fa-check')
let closeTimer = null

function clearCloseTimer() {
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

async function open() {
  isOpen.value = true
  clearCloseTimer()
  // 同步当前设置值
  exerciseMode.value = settings.exerciseMode
  codeMode.value = settings.codeMode
  // 重置按钮文本与图标
  displayButtonText.value = i18n.get('display_apply')
  displayIconClass.value = 'fas fa-check'
  document.body.classList.add('display-modal-open')
  await nextTick()
  cardRef.value?.focus({ preventScroll: true })
}

function close() {
  clearCloseTimer()
  isOpen.value = false
  document.body.classList.remove('display-modal-open')
}

function apply() {
  settings.setExerciseMode(exerciseMode.value)
  settings.setCodeMode(codeMode.value)

  // 显示"已应用"反馈
  displayButtonText.value = i18n.get('display_applied')
  displayIconClass.value = 'fas fa-check-circle'

  clearCloseTimer()
  closeTimer = setTimeout(() => {
    closeTimer = null
    close()
  }, 800)
}

function resetDefaults() {
  settings.resetDisplaySettings()
  exerciseMode.value = settings.exerciseMode
  codeMode.value = settings.codeMode
  displayButtonText.value = i18n.get('display_reset_done')
  displayIconClass.value = 'fas fa-rotate-left'

  clearCloseTimer()
  closeTimer = setTimeout(() => {
    closeTimer = null
    close()
  }, 800)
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
  clearCloseTimer()
  document.removeEventListener('keydown', onKeyDown)
  document.body.classList.remove('display-modal-open')
})

defineExpose({ open, close })
</script>

<style>
/* ==================================================
   显示弹窗：外壳与选项样式来自 assets/styles/modal.css，
   这里只保留显示设置的排版
   ================================================== */

.settings-modal-card.display-modal-card {
  width: min(620px, calc(100vw - 28px));
  min-height: 0;
  max-height: min(82vh, 700px);
}

.settings-modal-content.display-modal-content {
  display: block;
  min-height: 0;
}

.settings-section.display-section {
  position: relative;
}

.settings-section.display-section .settings-section__head {
  margin-bottom: 0.15rem;
}

.display-option-group + .display-option-group {
  margin-top: 1.1rem;
}

.display-option-list {
  display: grid;
  gap: 8px;
}

.display-actions {
  margin-top: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.6rem;
}

.display-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  border: 1px solid var(--notice-line-strong);
  background: var(--notice-paper-solid);
  color: var(--notice-ink-soft);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.display-reset-btn:hover {
  background: var(--notice-accent-wash);
  border-color: var(--notice-accent-veil);
  color: var(--notice-accent-deep);
}

.display-reset-btn:focus-visible {
  outline: 2px solid var(--notice-accent);
  outline-offset: 2px;
}

/* 响应式适配 */
@media (max-width: 720px) {
  .settings-modal-card.display-modal-card {
    width: 100%;
    max-height: min(92vh, 44rem);
  }

  .display-actions {
    justify-content: stretch;
  }

  .display-actions .settings-primary-btn {
    width: 100%;
  }
}
</style>
