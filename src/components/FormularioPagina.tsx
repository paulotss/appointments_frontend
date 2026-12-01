import { Paper } from '@mui/material'
import type { ComponentPropsWithoutRef } from 'react'

type FormularioPaginaProps = Pick<ComponentPropsWithoutRef<'form'>, 'children' | 'onSubmit'> & {
  colunas?: 1 | 2
}

export function FormularioPagina({ children, onSubmit, colunas = 2 }: FormularioPaginaProps) {
  return (
    <Paper
      component="form"
      variant="outlined"
      onSubmit={onSubmit}
      sx={{
        display: 'grid',
        alignItems: 'start',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 2,
        p: { xs: 1.5, sm: 2.5 },
        '@container app-page (min-width: 600px)': { gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` },
        '& > button[type="submit"]': { gridColumn: '1 / -1', justifySelf: { sm: 'start' } },
      }}
    >
      {children}
    </Paper>
  )
}
