import { zodResolver } from '@hookform/resolvers/zod'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Alert, Button, Stack, TextField, Typography } from '@mui/material'
import { FormularioPagina } from '../components/FormularioPagina'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { CbosAutocomplete } from '../components/CbosAutocomplete'
import {
  especialidadeSchema,
  type EspecialidadeFormValues,
} from '../schemas/especialidade.schema'
import { criarEspecialidade } from '../services/especialidades.service'

export function NovaEspecialidadePage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EspecialidadeFormValues>({
    resolver: zodResolver(especialidadeSchema),
    defaultValues: {
      name: '',
      cbosCode: '',
    },
  })

  async function onSubmit(values: EspecialidadeFormValues) {
    setLoading(true)
    setError(null)
    try {
      await criarEspecialidade(values)
      reset()
      navigate('/especialidades', { replace: true })
    } catch {
      setError('Nao foi possivel cadastrar a especialidade.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2} flexWrap="wrap">
        <Typography variant="h5" fontWeight={700}>
          Nova especialidade
        </Typography>
        <Button
          variant="outlined"
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/especialidades')}
        >
          Voltar para listagem
        </Button>
      </Stack>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <FormularioPagina onSubmit={handleSubmit(onSubmit)}>
        <TextField
          label="Nome da especialidade"
          error={Boolean(errors.name)}
          helperText={errors.name?.message}
          {...register('name')}
        />
        <CbosAutocomplete
          label="CBO-S"
          value={watch('cbosCode')}
          onChange={(code) => setValue('cbosCode', code, { shouldValidate: true })}
          error={Boolean(errors.cbosCode)}
          helperText={errors.cbosCode?.message ?? 'Código da ocupação desta especialidade'}
        />
        <Button type="submit" variant="contained" disabled={loading}>
          {loading ? 'Salvando...' : 'Cadastrar especialidade'}
        </Button>
      </FormularioPagina>
    </Stack>
  )
}
