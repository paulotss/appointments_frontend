import AddIcon from '@mui/icons-material/Add'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import { Button, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { Controller, useFieldArray, useForm, useWatch, type DefaultValues } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  pacienteSchema,
  type PacienteFormInput,
  type PacienteFormValues,
} from '../schemas/paciente.schema'
import type { HealthPlan } from '../types/planoSaude'
import { CampoData } from './CampoData'

interface PacienteFormProps {
  defaultValues: DefaultValues<PacienteFormInput>
  planos: HealthPlan[]
  loading: boolean
  submitLabel: string
  onSubmit: (values: PacienteFormValues) => void
  onCancel?: () => void
  formId?: string
  hideActions?: boolean
}

export function PacienteForm({
  defaultValues,
  planos,
  loading,
  submitLabel,
  onSubmit,
  onCancel,
  formId,
  hideActions = false,
}: PacienteFormProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PacienteFormInput, unknown, PacienteFormValues>({
    resolver: zodResolver(pacienteSchema),
    defaultValues,
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'insuranceCards',
  })

  const cardsWatch = useWatch({ control, name: 'insuranceCards' })

  return (
    <Stack component="form" id={formId} spacing={2} onSubmit={handleSubmit(onSubmit)}>
      <TextField
        label="Nome"
        error={Boolean(errors.name)}
        helperText={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="Telefone"
        error={Boolean(errors.phone)}
        helperText={errors.phone?.message}
        {...register('phone')}
      />
      <TextField
        label="E-mail (opcional)"
        type="email"
        error={Boolean(errors.email)}
        helperText={errors.email?.message}
        {...register('email')}
      />
      <Controller
        name="birthDate"
        control={control}
        render={({ field }) => (
          <CampoData
            label="Data de nascimento (opcional)"
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={Boolean(errors.birthDate)}
            helperText={errors.birthDate?.message}
          />
        )}
      />
      <TextField
        label="CPF (opcional)"
        error={Boolean(errors.cpf)}
        helperText={errors.cpf?.message}
        {...register('cpf')}
      />

      <Typography variant="subtitle2" fontWeight={700}>
        Cartões de plano
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Necessários para o XML TISS. Um cartão por plano.
      </Typography>
      {errors.insuranceCards?.root?.message || errors.insuranceCards?.message ? (
        <Typography color="error" variant="body2">
          {errors.insuranceCards.root?.message ?? errors.insuranceCards.message}
        </Typography>
      ) : null}
      {planos.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Cadastre um plano de saúde para informar cartões.
        </Typography>
      ) : null}

      {fields.map((field, index) => {
        const selecionados = (cardsWatch ?? [])
          .map((item, itemIndex) => (itemIndex === index ? undefined : item?.healthPlanId))
          .filter((id): id is number => typeof id === 'number')
        const opcoes = planos.filter(
          (plano) => !selecionados.includes(plano.id) || plano.id === cardsWatch?.[index]?.healthPlanId,
        )
        const itemError = errors.insuranceCards?.[index]

        return (
          <Stack key={field.id} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
            <input
              type="hidden"
              defaultValue={
                typeof (field as { cardId?: number }).cardId === 'number'
                  ? String((field as { cardId?: number }).cardId)
                  : ''
              }
              {...register(`insuranceCards.${index}.cardId`, {
                setValueAs: (value) =>
                  value === '' || value == null || Number.isNaN(Number(value))
                    ? undefined
                    : Number(value),
              })}
            />
            <Controller
              name={`insuranceCards.${index}.healthPlanId`}
              control={control}
              render={({ field: planField }) => (
                <TextField
                  select
                  label="Plano de saúde"
                  value={planField.value ?? ''}
                  onChange={(event) => planField.onChange(Number(event.target.value))}
                  error={Boolean(itemError?.healthPlanId)}
                  helperText={itemError?.healthPlanId?.message ?? ' '}
                  sx={{ flex: 1, width: { xs: '100%', sm: 'auto' }, minWidth: 0 }}
                >
                  <MenuItem value="" disabled>
                    Selecione um plano
                  </MenuItem>
                  {opcoes.map((plano) => (
                    <MenuItem key={plano.id} value={plano.id}>
                      {plano.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <TextField
              label="Número do cartão"
              error={Boolean(itemError?.cardNumber)}
              helperText={itemError?.cardNumber?.message ?? ' '}
              sx={{ flex: 1, width: { xs: '100%', sm: 'auto' }, minWidth: 0 }}
              {...register(`insuranceCards.${index}.cardNumber`)}
            />
            <Controller
              name={`insuranceCards.${index}.expirationDate`}
              control={control}
              render={({ field }) => (
                <CampoData
                  label="Validade (opcional)"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  inputRef={field.ref}
                  error={Boolean(itemError?.expirationDate)}
                  helperText={itemError?.expirationDate?.message ?? ' '}
                  sx={{ width: { xs: '100%', sm: 180 } }}
                />
              )}
            />
            <IconButton aria-label="Remover cartão" onClick={() => remove(index)} sx={{ mt: 0.5 }}>
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>
        )
      })}

      <Button
        type="button"
        startIcon={<AddIcon />}
        onClick={() =>
          append({
            healthPlanId: undefined as unknown as number,
            cardNumber: '',
            expirationDate: '',
          })
        }
        disabled={planos.length === 0 || fields.length >= planos.length}
        sx={{ alignSelf: 'flex-start' }}
      >
        Adicionar cartão
      </Button>

      {hideActions ? null : (
        <Stack direction="row" spacing={1.5}>
          {onCancel ? (
            <Button type="button" onClick={onCancel} disabled={loading}>
              Cancelar
            </Button>
          ) : null}
          <Button type="submit" variant="contained" disabled={loading}>
            {loading ? 'Salvando...' : submitLabel}
          </Button>
        </Stack>
      )}
    </Stack>
  )
}
