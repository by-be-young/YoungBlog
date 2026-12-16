/**
 * 显示设置 Store
 * 管理沉浸模式、宽屏偏好、习题显示模式、代码块显示状态
 *
 * 持久化：exerciseMode / codeMode / isWide 写入 localStorage（yb-settings-v1），
 * 刷新或切换文章后保留；isImmersive 为会话态，离开详情页即退出。
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const SETTINGS_STORAGE_KEY = 'yb-settings-v1'
const STORAGE_VERSION = 1

export const EXERCISE_MODES = ['hide', 'collapse', 'practice', 'expand']
export const CODE_MODES = ['peek', 'collapse', 'expand']

const DEFAULT_DISPLAY_SETTINGS = {
    exerciseMode: 'collapse',
    codeMode: 'peek',
    isWide: false,
}

/** 读取并校验持久化设置；缺省、版本不符或损坏时回退默认值 */
function loadPersistedSettings() {
    try {
        if (typeof localStorage === 'undefined') return { ...DEFAULT_DISPLAY_SETTINGS }
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
        if (!raw) return { ...DEFAULT_DISPLAY_SETTINGS }
        const data = JSON.parse(raw)
        if (!data || data.version !== STORAGE_VERSION) return { ...DEFAULT_DISPLAY_SETTINGS }
        return {
            exerciseMode: EXERCISE_MODES.includes(data.exerciseMode)
                ? data.exerciseMode
                : DEFAULT_DISPLAY_SETTINGS.exerciseMode,
            codeMode: CODE_MODES.includes(data.codeMode)
                ? data.codeMode
                : DEFAULT_DISPLAY_SETTINGS.codeMode,
            isWide: typeof data.isWide === 'boolean'
                ? data.isWide
                : DEFAULT_DISPLAY_SETTINGS.isWide,
        }
    } catch {
        return { ...DEFAULT_DISPLAY_SETTINGS }
    }
}

export const useSettingsStore = defineStore('settings', () => {
    const persisted = loadPersistedSettings()

    const isImmersive = ref(false)
    const isWide = ref(persisted.isWide)
    const exerciseMode = ref(persisted.exerciseMode)   // 'hide' | 'collapse' | 'practice' | 'expand'
    const codeMode = ref(persisted.codeMode)           // 'peek' | 'collapse' | 'expand'（半展开 / 收起 / 展开）

    /** 写入 localStorage；隐私模式或配额不足时只保留内存状态 */
    function persist() {
        try {
            if (typeof localStorage === 'undefined') return
            localStorage.setItem(
                SETTINGS_STORAGE_KEY,
                JSON.stringify({
                    version: STORAGE_VERSION,
                    exerciseMode: exerciseMode.value,
                    codeMode: codeMode.value,
                    isWide: isWide.value,
                }),
            )
        } catch {
            /* 存储不可用时静默降级为会话内设置 */
        }
    }

    function toggleImmersive() {
        isImmersive.value = !isImmersive.value
        if (isImmersive.value && !isWide.value) {
            isWide.value = true
            persist()
        }
    }

    function setExerciseMode(mode) {
        if (!EXERCISE_MODES.includes(mode)) return
        if (exerciseMode.value === mode) return
        exerciseMode.value = mode
        persist()
    }

    function setCodeMode(mode) {
        if (!CODE_MODES.includes(mode)) return
        if (codeMode.value === mode) return
        codeMode.value = mode
        persist()
    }

    /** 恢复默认显示设置（不影响当前沉浸态与界面语言） */
    function resetDisplaySettings() {
        exerciseMode.value = DEFAULT_DISPLAY_SETTINGS.exerciseMode
        codeMode.value = DEFAULT_DISPLAY_SETTINGS.codeMode
        isWide.value = DEFAULT_DISPLAY_SETTINGS.isWide
        persist()
    }

    return {
        isImmersive,
        isWide,
        exerciseMode,
        codeMode,
        toggleImmersive,
        setExerciseMode,
        setCodeMode,
        resetDisplaySettings,
    }
})