<template>
  <section class="article-actions" :aria-label="i18n.get('article_actions_label')">
    <div class="article-actions-row">
      <button type="button" class="article-action-btn" @click="copyLink">
        <i class="fas fa-link" aria-hidden="true"></i>
        <span>{{ i18n.get('article_copy_link') }}</span>
      </button>

      <button type="button" class="article-action-btn" @click="copyCitation">
        <i class="fas fa-link" aria-hidden="true"></i>
        <span>{{ i18n.get('article_copy_link') }}</span>
      </button>

      <button type="button" class="article-action-btn" @click="copyCitation">
        <i class="fas fa-copy" aria-hidden="true"></i>
        <span>{{ i18n.get('article_copy_citation') }}</span>
      </button>

      <button v-if="canNativeShare" type="button" class="article-action-btn" @click="shareArticle">
        <i class="fas fa-file-export" aria-hidden="true"></i>
        <span>{{ i18n.get('article_share') }}</span>
      </button>

      <a
        class="article-action-link"
        :href="issueUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        <i class="fas fa-circle-exclamation" aria-hidden="true"></i>
        <span>{{ i18n.get('feedback_link') }}</span>
      </a>
    </div>

    <p
      class="article-actions-status"
      :class="{ 'is-error': statusType === 'error' }"
      role="status"
      aria-live="polite"
    >
      {{ statusMessage }}
    </p>
  </section>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useI18nStore } from '@/shared/stores/i18nStore'

const props = defineProps({
  blog: {
    type: Object,
    required: true,
  },
  permalink: {
    type: String,
    default: '',
  },
})

const i18n = useI18nStore()
const statusKey = ref('')
const statusType = ref('')
let statusTimer = null

const statusMessage = computed(() => (statusKey.value ? i18n.get(statusKey.value) : ''))

const canNativeShare = computed(
  () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
)

const citationText = computed(() =>
  [props.blog?.title, i18n.get('seo_author'), props.blog?.date, props.permalink]
    .filter(Boolean)
    .join('. '),
)

const issueUrl = computed(() => {
  const title = String(props.blog?.title || '')
  const url = String(props.permalink || '')
  const issueTitle = i18n
    .get('feedback_issue_title')
    .replace(/\{title\}/g, title)
  const issueBody = i18n
    .get('feedback_issue_body')
    .replace(/\{title\}/g, title)
    .replace(/\{url\}/g, url)
  return `https://github.com/by-be-young/YoungBlog/issues/new?title=${encodeURIComponent(
    issueTitle,
  )}&body=${encodeURIComponent(issueBody)}`
})

function setStatus(key, type = 'success') {
  statusKey.value = key
  statusType.value = type
  clearTimeout(statusTimer)
  statusTimer = setTimeout(() => {
    statusKey.value = ''
    statusType.value = ''
    statusTimer = null
  }, 1800)
}

async function writeClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    textarea.style.pointerEvents = 'none'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    let copied = false
    try {
      copied = document.execCommand('copy')
    } finally {
      textarea.remove()
    }
    return copied
  } catch (error) {
    console.error('[ArticleActions] copy failed', error)
    return false
  }
}

async function copyLink() {
  if (!props.permalink) {
    setStatus('article_copy_failed', 'error')
    return
  }
  const copied = await writeClipboard(props.permalink)
  setStatus(copied ? 'article_link_copied' : 'article_copy_failed', copied ? 'success' : 'error')
}

async function copyCitation() {
  if (!citationText.value) {
    setStatus('article_copy_failed', 'error')
    return
  }
  const copied = await writeClipboard(citationText.value)
  setStatus(
    copied ? 'article_citation_copied' : 'article_copy_failed',
    copied ? 'success' : 'error',
  )
}

async function shareArticle() {
  try {
    await navigator.share({
      title: props.blog?.title || '',
      url: props.permalink,
    })
  } catch (error) {
    if (error?.name === 'AbortError') return
    console.error('[ArticleActions] share failed', error)
    setStatus('article_copy_failed', 'error')
  }
}

onUnmounted(() => {
  clearTimeout(statusTimer)
})
</script>

<style scoped>
.article-actions {
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px dashed rgba(23, 34, 47, 0.12);
}

.article-actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.article-action-btn,
.article-action-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(200, 64, 112, 0.18);
  background: rgba(255, 252, 246, 0.86);
  color: #765461;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
  cursor: pointer;
  transition:
    background 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    transform 0.18s ease;
}

.article-action-btn:hover,
.article-action-link:hover {
  background: rgba(255, 233, 240, 0.92);
  border-color: rgba(200, 64, 112, 0.34);
  color: #8c2f53;
  transform: translateY(-1px);
}

.article-action-btn:focus-visible,
.article-action-link:focus-visible {
  outline: 3px solid rgba(200, 64, 112, 0.42);
  outline-offset: 2px;
}

.article-action-link {
  margin-left: auto;
  border-color: rgba(136, 187, 167, 0.32);
  color: #376657;
}

.article-action-link:hover {
  background: rgba(230, 247, 240, 0.94);
  border-color: rgba(136, 187, 167, 0.52);
  color: #285446;
}

.article-action-btn i,
.article-action-link i {
  font-size: 0.86rem;
  opacity: 0.9;
}

.article-actions-status {
  margin: 8px 0 0;
  min-height: 1.2em;
  font-size: 0.84rem;
  font-weight: 600;
  color: #376657;
}

.article-actions-status.is-error {
  color: #a63a5b;
}

@media (max-width: 720px) {
  .article-action-link {
    margin-left: 0;
  }

  .article-action-btn,
  .article-action-link {
    min-height: 42px;
    padding: 8px 13px;
    font-size: 0.88rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .article-action-btn,
  .article-action-link {
    transition: none;
  }
}
</style>