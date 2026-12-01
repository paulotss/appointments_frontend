import { Box, Paper, Skeleton, Stack, Typography } from '@mui/material'

interface CarregamentoPaginaProps {
  mensagem: string
  tipo?: 'tabela' | 'formulario' | 'detalhe' | 'calendario' | 'grafico'
}

export function CarregamentoPagina({ mensagem, tipo = 'tabela' }: CarregamentoPaginaProps) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack spacing={1.5} role="status">
        <Typography variant="body2" color="text.secondary">{mensagem}</Typography>
        {tipo === 'formulario' && (
          <Box aria-hidden sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } }}>
            {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={40} />)}
            <Skeleton variant="rounded" height={64} sx={{ gridColumn: '1 / -1' }} />
          </Box>
        )}
        {tipo === 'detalhe' && (
          <Stack spacing={1} aria-hidden>
            <Skeleton height={25} width="40%" />
            <Skeleton width="80%" />
            <Skeleton width="62%" />
            <Skeleton width="70%" />
          </Stack>
        )}
        {(tipo === 'calendario' || tipo === 'grafico') && (
          <Skeleton aria-hidden variant="rounded" height={tipo === 'calendario' ? 320 : 220} />
        )}
        {tipo === 'tabela' && (
          <Stack spacing={1} aria-hidden>
            <Skeleton height={24} width="48%" />
            {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} variant="rounded" height={36} />)}
          </Stack>
        )}
      </Stack>
    </Paper>
  )
}
