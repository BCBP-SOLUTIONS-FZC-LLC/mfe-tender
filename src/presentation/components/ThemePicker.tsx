import { useCallback, useId, useRef } from 'react'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { APP_ID } from '../../shared/constants/app'
import { useDismiss } from '../../shared/hooks/useDismiss'
import { APP_THEME_OPTIONS, type AppThemeId } from '../../shared/ui/theme/daisyThemes'
import { dashBorderClass, dashSurfaceClass } from '../../shared/ui/theme/themeMode'

function IconPalette({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M12 3a9 9 0 100 18h1.5a2.5 2.5 0 002.5-2.5V18a2 2 0 012-2h.5A6.5 6.5 0 0012 3z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="7.5" cy="10" r="1.2" fill="currentColor" />
      <circle cx="10.5" cy="7.5" r="1.2" fill="currentColor" />
      <circle cx="14" cy="8" r="1.2" fill="currentColor" />
      <circle cx="16" cy="11.5" r="1.2" fill="currentColor" />
    </svg>
  )
}

type ThemePickerProps = {
  activeThemeId: AppThemeId
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (themeId: AppThemeId) => void
}

export function ThemePicker({ activeThemeId, open, onOpenChange, onSelect }: ThemePickerProps) {
  const t = useT(APP_ID)
  const panelRef = useRef<HTMLDivElement>(null)
  const auraHeading = useId()
  const daisyHeading = useId()
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  // A menu of radio items: focus starts on the current theme; arrows, Home/End, Escape (focus back on the trigger).
  useDismiss(open, close, { panelRef, trigger: '[data-theme-picker-trigger]', menu: true })

  const auraThemes = APP_THEME_OPTIONS.filter((t) => t.group === 'aura')
  const daisyThemes = APP_THEME_OPTIONS.filter((t) => t.group === 'daisy')

  return (
    <div className="relative">
      <button
        type="button"
        data-theme-picker-trigger
        onClick={() => onOpenChange(!open)}
        className="rounded-lg p-2 text-aura-muted hover:bg-aura-hover"
        aria-label={t('theme.choose')}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <IconPalette className="h-5 w-5 text-aura-text" />
      </button>
      {open ? (
        <div
          ref={panelRef}
          role="menu"
          aria-label={t('theme.list')}
          className={`absolute end-0 top-[calc(100%+0.35rem)] z-50 max-h-[min(24rem,70vh)] w-[min(100vw-2rem,14rem)] overflow-y-auto rounded-xl border py-2 shadow-lg ${dashBorderClass} ${dashSurfaceClass}`}
        >
          <p id={auraHeading} className="px-3 pb-1 pt-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-aura-muted">
            {t('theme.appThemes')}
          </p>
          <div role="group" aria-labelledby={auraHeading}>
          {auraThemes.map((theme) => (
            <ThemeOption
              key={theme.id}
              label={theme.label}
              selected={activeThemeId === theme.id}
              onSelect={() => {
                onSelect(theme.id)
                onOpenChange(false)
              }}
            />
          ))}
          </div>
          <div className={`my-1.5 border-t ${dashBorderClass}`} role="separator" />
          <p id={daisyHeading} className="px-3 pb-1 text-[0.65rem] font-semibold uppercase tracking-wider text-aura-muted">
            {t('theme.daisy')}
          </p>
          <div role="group" aria-labelledby={daisyHeading}>
          {daisyThemes.map((theme) => (
            <ThemeOption
              key={theme.id}
              label={theme.label}
              selected={activeThemeId === theme.id}
              onSelect={() => {
                onSelect(theme.id)
                onOpenChange(false)
              }}
            />
          ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ThemeOption({
  label,
  selected,
  onSelect,
}: {
  label: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-start text-sm transition-colors hover:bg-aura-hover ${
        selected ? 'bg-aura-primary-soft font-medium text-[color:var(--aura-primary-on-soft)]' : 'text-aura-text'
      }`}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${selected ? 'bg-aura-primary' : 'bg-aura-border'}`}
        aria-hidden
      />
      {label}
    </button>
  )
}
