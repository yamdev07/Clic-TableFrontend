import { describe, it, expect, beforeEach } from 'vitest'
import { THEME_STORAGE_KEY, applyTheme, initTheme, resolveInitialTheme, useTheme } from '@/composables/useTheme'

describe('thème', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('le choix mémorisé passe avant le réglage du navigateur', () => {
    expect(resolveInitialTheme('dark', false)).toBe('dark')
    expect(resolveInitialTheme('light', true)).toBe('light')
  })

  it('sans choix mémorisé, le mode clair par défaut', () => {
    expect(resolveInitialTheme(null, true)).toBe('light')
    expect(resolveInitialTheme(null, false)).toBe('light')
    expect(resolveInitialTheme('n’importe quoi', false)).toBe('light')
  })

  it('applique le thème sur l’élément racine', () => {
    const root = document.createElement('div')

    applyTheme('dark', root)
    expect(root.getAttribute('data-theme')).toBe('dark')
    applyTheme('light', root)
    expect(root.getAttribute('data-theme')).toBe('light')
  })

  it('initTheme relit le choix mémorisé', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')

    expect(initTheme()).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('setTheme applique et mémorise le choix', () => {
    initTheme()
    const { theme, setTheme } = useTheme()

    setTheme('dark')

    expect(theme.value).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })
})
