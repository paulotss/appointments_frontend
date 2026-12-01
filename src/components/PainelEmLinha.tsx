import { Paper, Stack, Typography } from '@mui/material'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { TOP_BAR_HEIGHT } from '../layouts/layoutMetrics'

interface PainelEmLinhaProps {
  open?: boolean
  titulo: ReactNode
  onClose?: () => void
  children: ReactNode
}

export function PainelEmLinha({ open = true, titulo, onClose, children }: PainelEmLinhaProps) {
  const id = useId()
  const painel = useRef<HTMLElement>(null)
  const cabecalho = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!open) return
    const anterior = document.activeElement
    const secao = painel.current
    const frame = requestAnimationFrame(() => {
      cabecalho.current?.focus({ preventScroll: true })
      secao?.scrollIntoView({ block: 'start' })
    })

    return () => {
      cancelAnimationFrame(frame)
      const foco = document.activeElement
      if (anterior instanceof HTMLElement && (foco === document.body || secao?.contains(foco))) {
        requestAnimationFrame(() => {
          if (anterior.isConnected && document.activeElement === document.body) anterior.focus()
        })
      }
    }
  }, [open])

  if (!open) return null

  return (
    <Paper
      component="section"
      variant="outlined"
      ref={painel}
      aria-labelledby={id}
      sx={{ minWidth: 0, p: { xs: 1.5, sm: 2.5 }, scrollMarginTop: TOP_BAR_HEIGHT + 16 }}
      onKeyDown={(event) => {
        if (onClose && event.key === 'Escape' && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <Stack spacing={2}>
        <Typography ref={cabecalho} tabIndex={-1} variant="h6" id={id}>{titulo}</Typography>
        {children}
      </Stack>
    </Paper>
  )
}

export function AcoesPainel({ children }: { children: ReactNode }) {
  return (
    <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} justifyContent="flex-end">
      {children}
    </Stack>
  )
}
