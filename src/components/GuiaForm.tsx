import { zodResolver } from '@hookform/resolvers/zod'
import AddIcon from '@mui/icons-material/Add'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { CarregamentoPagina } from './CarregamentoPagina'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useFieldArray, useForm, useWatch, type DefaultValues } from 'react-hook-form'
import { guiaSchema, type GuiaFormInput, type GuiaFormValues } from '../schemas/guia.schema'
import { getUserRole } from '../services/authStorage'
import { listarProcedimentos } from '../services/procedures.service'
import { CampoData } from './CampoData'
import { GrauParticipacaoField } from './GrauParticipacaoField'
import { DatasSessoesProcedimento } from './DatasSessoesProcedimento'
import {
  GUIDE_DOCUMENT_MAX_FILES,
  INSURANCE_GUIDE_STATUSES,
  INSURANCE_GUIDE_STATUS_LABELS,
} from '../types/guia'
import type { Patient } from '../types/paciente'
import type { HealthPlan } from '../types/planoSaude'
import type { Procedure } from '../types/procedimento'
import { tissCodeDoPlano, valorDoPlano } from '../types/procedimento'
import type { HealthProfessional } from '../types/profissional'
import { TISS_GUIDE_TYPE_LABELS } from '../types/tiss'
import { mensagemErroApi } from '../utils/apiError'
import { adicionarDiasISO, hojeLocalISO } from '../utils/dataISO'
import { proporDatasSessoes } from '../utils/proporDatasSessoes'
import { ACCEPT_ARQUIVOS_GUIA, validarArquivosGuia } from '../utils/guiaArquivos'
import { formatarTamanhoArquivo } from '../utils/pagamentoArquivos'
import { CampoValorMoeda } from './CampoValorMoeda'
import { PacienteBuscaAutocomplete } from './PacienteBuscaAutocomplete'
import { ProfissionalBuscaAutocomplete } from './ProfissionalBuscaAutocomplete'
import {
  ProfissionalSolicitanteFields,
  type SolicitanteFormValue,
} from './ProfissionalSolicitanteFields'
import { SeletorCbosExecutante } from './SeletorCbosExecutante'

interface GuiaFormProps {
  defaultValues: DefaultValues<GuiaFormInput>
  pacientes: Patient[]
  profissionais: HealthProfessional[]
  planos: HealthPlan[]
  loading: boolean
  submitLabel: string
  patientLocked?: boolean
  professionalLocked?: boolean
  onSubmit: (values: GuiaFormValues, arquivos: File[]) => void
  onCancel?: () => void
  guideNumberServerError?: string | null
}

export function GuiaForm({
  defaultValues,
  pacientes,
  profissionais,
  planos,
  loading,
  submitLabel,
  patientLocked = false,
  professionalLocked = false,
  onSubmit,
  onCancel,
  guideNumberServerError,
}: GuiaFormProps) {
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<GuiaFormInput, unknown, GuiaFormValues>({
    resolver: zodResolver(guiaSchema),
    defaultValues: {
      executorCbosCode: '',
      tissGuideType: null,
      requesterName: '',
      requesterCouncilType: '',
      requesterCouncilNumber: '',
      requesterCouncilUf: '',
      requesterCbosCode: '',
      saveRequesterForNextAuthorizations: false,
      ...defaultValues,
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'procedures' })
  const healthPlanId = useWatch({ control, name: 'healthPlanId' })
  const authorizationDate = useWatch({ control, name: 'authorizationDate' })
  const healthProfessionalId = useWatch({ control, name: 'healthProfessionalId' })
  const proceduresWatch = useWatch({ control, name: 'procedures' })
  const registrarSessoes = useWatch({ control, name: 'registrarSessoes' })
  const role = getUserRole()
  const podeRegistrarSessoes = role === 'ADMIN' || role === 'RECEPTIONIST'
  const [sessoesTouched, setSessoesTouched] = useState<Set<number>>(new Set())

  const [procedimentosPlano, setProcedimentosPlano] = useState<Procedure[]>([])
  const [loadingProcedimentos, setLoadingProcedimentos] = useState(false)
  const [errorProcedimentos, setErrorProcedimentos] = useState<string | null>(null)

  const [pacienteSelecionado, setPacienteSelecionado] = useState<Patient | null>(
    () => pacientes.find((item) => item.id === defaultValues.patientId) ?? null,
  )
  const [profissionalSelecionado, setProfissionalSelecionado] = useState<HealthProfessional | null>(
    () => profissionais.find((item) => item.id === defaultValues.healthProfessionalId) ?? null,
  )
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [arquivos, setArquivos] = useState<File[]>([])
  const [fileError, setFileError] = useState<string | null>(null)

  const especialidadeIdsDoProfissional = useMemo(() => {
    const profissional =
      profissionalSelecionado ?? profissionais.find((item) => item.id === healthProfessionalId)
    return new Set((profissional?.specialties ?? []).map((item) => item.specialtyId))
  }, [profissionalSelecionado, profissionais, healthProfessionalId])

  const procedimentosElegiveis = useMemo(() => {
    if (especialidadeIdsDoProfissional.size === 0) return []
    const daEspecialidade = procedimentosPlano.filter((item) =>
      especialidadeIdsDoProfissional.has(item.specialtyId),
    )
    const primeiroId = proceduresWatch?.[0]?.procedureId
    const primeiro =
      primeiroId != null ? daEspecialidade.find((item) => item.id === primeiroId) : undefined
    if (!primeiro) return daEspecialidade
    return daEspecialidade.filter(
      (item) =>
        item.tissGuideType === primeiro.tissGuideType && item.specialtyId === primeiro.specialtyId,
    )
  }, [procedimentosPlano, especialidadeIdsDoProfissional, proceduresWatch])

  const tipoGuiaAtual = useMemo(() => {
    const primeiroId = proceduresWatch?.[0]?.procedureId
    if (primeiroId == null) return null
    return procedimentosPlano.find((item) => item.id === primeiroId)?.tissGuideType ?? null
  }, [proceduresWatch, procedimentosPlano])

  const executorCbosCode = useWatch({ control, name: 'executorCbosCode' }) ?? ''
  const requesterName = useWatch({ control, name: 'requesterName' }) ?? ''
  const requesterCouncilType = useWatch({ control, name: 'requesterCouncilType' }) ?? ''
  const requesterCouncilNumber = useWatch({ control, name: 'requesterCouncilNumber' }) ?? ''
  const requesterCouncilUf = useWatch({ control, name: 'requesterCouncilUf' }) ?? ''
  const requesterCbosCode = useWatch({ control, name: 'requesterCbosCode' }) ?? ''
  const saveRequester = useWatch({ control, name: 'saveRequesterForNextAuthorizations' }) ?? false

  useEffect(() => {
    setValue('tissGuideType', tipoGuiaAtual)
  }, [setValue, tipoGuiaAtual])

  const solicitanteValor: SolicitanteFormValue = {
    name: requesterName,
    councilType: requesterCouncilType as SolicitanteFormValue['councilType'],
    councilNumber: requesterCouncilNumber,
    councilUf: requesterCouncilUf,
    cbosCode: requesterCbosCode,
    saveForNext: Boolean(saveRequester),
  }

  const prazoPlano = planos.find((item) => item.id === healthPlanId)?.submissionDeadlineDays

  useEffect(() => {
    if (!guideNumberServerError) return
    setError('guideNumber', { type: 'server', message: guideNumberServerError })
  }, [guideNumberServerError, setError])

  useEffect(() => {
    if (!authorizationDate || prazoPlano == null) return
    setValue('expirationDate', adicionarDiasISO(authorizationDate, prazoPlano))
  }, [authorizationDate, prazoPlano, setValue])

  const quantidadesAutorizadas = (proceduresWatch ?? [])
    .map((item) => item?.authorizedQuantity ?? '')
    .join(',')

  useEffect(() => {
    if (!registrarSessoes || !authorizationDate) return
    const atuais = getValues('procedures') ?? []
    atuais.forEach((item, index) => {
      if (sessoesTouched.has(index)) return
      const quantidade = item?.authorizedQuantity
      if (typeof quantidade !== 'number' || !Number.isInteger(quantidade) || quantidade < 1) return
      setValue(
        `procedures.${index}.sessionDates`,
        proporDatasSessoes(authorizationDate, hojeLocalISO(), quantidade),
      )
    })
  }, [registrarSessoes, authorizationDate, quantidadesAutorizadas, sessoesTouched, getValues, setValue])

  useEffect(() => {
    const atuais = getValues('procedures') ?? []
    atuais.forEach((_, index) => {
      setValue(`procedures.${index}.value`, undefined as unknown as number)
    })
    async function carregarProcedimentos() {
      if (healthPlanId == null) {
        setProcedimentosPlano([])
        return
      }
      setLoadingProcedimentos(true)
      setErrorProcedimentos(null)
      try {
        const data = await listarProcedimentos({ healthPlanId })
        setProcedimentosPlano(data)
      } catch (err) {
        setErrorProcedimentos(mensagemErroApi(err, 'Não foi possível carregar os procedimentos do plano.'))
        setProcedimentosPlano([])
      } finally {
        setLoadingProcedimentos(false)
      }
    }
    void carregarProcedimentos()
  }, [healthPlanId, getValues, setValue])

  useEffect(() => {
    if (healthPlanId == null) return
    const atuais = getValues('procedures') ?? []
    atuais.forEach((item, index) => {
      if (item?.procedureId == null) return
      const atual = getValues(`procedures.${index}.value`)
      if (atual != null) return
      const proc = procedimentosPlano.find((p) => p.id === item.procedureId)
      const valor = valorDoPlano(proc, healthPlanId)
      if (valor != null) setValue(`procedures.${index}.value`, valor)
    })
  }, [healthPlanId, procedimentosPlano, getValues, setValue])

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit((values) => onSubmit(values, arquivos))}>
      <Controller
        name="patientId"
        control={control}
        render={({ field: { onChange, value, ref, onBlur } }) => (
          <PacienteBuscaAutocomplete
            value={pacienteSelecionado?.id === value ? pacienteSelecionado : pacientes.find((item) => item.id === value) ?? null}
            onChange={(paciente) => {
              setPacienteSelecionado(paciente)
              onChange(paciente?.id)
            }}
            onBlur={onBlur}
            inputRef={ref}
            disabled={patientLocked}
            error={Boolean(errors.patientId)}
            helperText={errors.patientId?.message}
          />
        )}
      />
      <Controller
        name="healthPlanId"
        control={control}
        render={({ field: { onChange, value, ref, onBlur } }) => (
          <Autocomplete
            options={planos}
            getOptionLabel={(plano) => plano.name}
            isOptionEqualToValue={(option, selected) => option.id === selected.id}
            value={planos.find((plano) => plano.id === value) ?? null}
            onChange={(_, plano) => onChange(plano?.id)}
            onBlur={onBlur}
            renderInput={(params) => (
              <TextField
                {...params}
                inputRef={ref}
                label="Plano de saúde"
                error={Boolean(errors.healthPlanId)}
                helperText={errors.healthPlanId?.message}
              />
            )}
          />
        )}
      />
      <Controller
        name="healthProfessionalId"
        control={control}
        render={({ field: { onChange, value, ref, onBlur } }) => (
          <ProfissionalBuscaAutocomplete
            value={
              profissionalSelecionado?.id === value
                ? profissionalSelecionado
                : profissionais.find((item) => item.id === value) ?? null
            }
            onChange={(profissional) => {
              setProfissionalSelecionado(profissional)
              onChange(profissional?.id)
            }}
            onBlur={onBlur}
            inputRef={ref}
            disabled={professionalLocked}
            somenteAtivos
            error={Boolean(errors.healthProfessionalId)}
            helperText={errors.healthProfessionalId?.message}
          />
        )}
      />
      {profissionalSelecionado || profissionais.some((item) => item.id === healthProfessionalId) ? (
        <SeletorCbosExecutante
          profissional={
            profissionalSelecionado ?? profissionais.find((item) => item.id === healthProfessionalId) ?? null
          }
          value={executorCbosCode}
          onChange={(code) => setValue('executorCbosCode', code, { shouldValidate: true })}
          error={errors.executorCbosCode?.message}
        />
      ) : null}
      <Controller
        name="status"
        control={control}
        render={({ field }) => (
          <TextField
            select
            label="Status"
            value={field.value}
            onChange={field.onChange}
            error={Boolean(errors.status)}
            helperText={errors.status?.message ?? ' '}
          >
            {INSURANCE_GUIDE_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {INSURANCE_GUIDE_STATUS_LABELS[status]}
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <Controller
        name="guideNumber"
        control={control}
        render={({ field }) => (
          <TextField
            label="Número da guia do prestador"
            value={field.value ?? ''}
            onChange={(event) => {
              field.onChange(event)
              if (errors.guideNumber?.type === 'server') {
                clearErrors('guideNumber')
              }
            }}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={Boolean(errors.guideNumber)}
            helperText={errors.guideNumber?.message ?? 'Obrigatório no XML TISS'}
          />
        )}
      />
      <Controller
        name="operatorGuideNumber"
        control={control}
        render={({ field }) => (
          <TextField
            label="Número da guia da operadora"
            value={field.value ?? ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            inputProps={{ maxLength: 20 }}
            error={Boolean(errors.operatorGuideNumber)}
            helperText={errors.operatorGuideNumber?.message ?? 'Opcional'}
          />
        )}
      />
      <Controller
        name="authorizationPassword"
        control={control}
        render={({ field }) => (
          <TextField
            label="Senha"
            value={field.value ?? ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            inputProps={{ maxLength: 20 }}
            error={Boolean(errors.authorizationPassword)}
            helperText={
              errors.authorizationPassword?.message ??
              'Opcional. Algumas operadoras exigem esta senha no XML de SP/SADT.'
            }
          />
        )}
      />
      {tipoGuiaAtual === 'sp_sadt' ? (
        <Controller
          name="participationDegree"
          control={control}
          render={({ field }) => (
            <GrauParticipacaoField
              value={field.value}
              onChange={field.onChange}
              error={Boolean(errors.participationDegree)}
              helperText={errors.participationDegree?.message}
            />
          )}
        />
      ) : null}
      {tipoGuiaAtual === 'sp_sadt' ? (
        <ProfissionalSolicitanteFields
          value={solicitanteValor}
          onChange={(next) => {
            setValue('requesterName', next.name, { shouldValidate: true })
            setValue('requesterCouncilType', next.councilType, { shouldValidate: true })
            setValue('requesterCouncilNumber', next.councilNumber, { shouldValidate: true })
            setValue('requesterCouncilUf', next.councilUf, { shouldValidate: true })
            setValue('requesterCbosCode', next.cbosCode, { shouldValidate: true })
            setValue('saveRequesterForNextAuthorizations', next.saveForNext)
          }}
          errors={{
            name: errors.requesterName?.message,
            councilType: errors.requesterCouncilType?.message,
            councilNumber: errors.requesterCouncilNumber?.message,
            councilUf: errors.requesterCouncilUf?.message,
            cbosCode: errors.requesterCbosCode?.message,
          }}
        />
      ) : null}
      <Controller
        name="authorizationDate"
        control={control}
        render={({ field }) => (
          <CampoData
            label="Data de autorização"
            value={field.value}
            onChange={field.onChange}
            error={Boolean(errors.authorizationDate)}
            helperText={errors.authorizationDate?.message ?? ' '}
          />
        )}
      />
      <Controller
        name="expirationDate"
        control={control}
        render={({ field }) => (
          <CampoData
            label="Data de validade"
            value={field.value}
            onChange={field.onChange}
            error={Boolean(errors.expirationDate)}
            helperText={
              errors.expirationDate?.message ??
              (prazoPlano != null
                ? `Sugestão: data de autorização + prazo do plano (${prazoPlano} dias). Pode ser alterada.`
                : 'Selecione o plano e a data de autorização para sugerir a validade.')
            }
          />
        )}
      />

      <Typography variant="subtitle2" fontWeight={700}>
        Procedimentos
      </Typography>
      {tipoGuiaAtual ? (
        <Alert severity="info">
          Esta guia será {TISS_GUIDE_TYPE_LABELS[tipoGuiaAtual]}. Os demais procedimentos precisam ser
          do mesmo tipo e da mesma especialidade.
        </Alert>
      ) : null}
      {errors.procedures?.root?.message || errors.procedures?.message ? (
        <Alert severity="error">{errors.procedures.root?.message ?? errors.procedures.message}</Alert>
      ) : null}
      {errorProcedimentos ? <Alert severity="error">{errorProcedimentos}</Alert> : null}
      {healthPlanId == null ? (
        <Alert severity="info">Selecione o plano de saúde para listar procedimentos com preço cadastrado.</Alert>
      ) : null}
      {healthPlanId != null && healthProfessionalId == null ? (
        <Alert severity="info">
          Selecione o profissional para filtrar procedimentos das especialidades atendidas.
        </Alert>
      ) : null}
      {podeRegistrarSessoes ? (
        <Controller
          name="registrarSessoes"
          control={control}
          render={({ field }) => (
            <FormControlLabel
              control={
                <Checkbox
                  checked={Boolean(field.value)}
                  onChange={(_, checked) => {
                    field.onChange(checked)
                    setSessoesTouched(new Set())
                    const atuais = getValues('procedures') ?? []
                    const autorizacao = getValues('authorizationDate')
                    atuais.forEach((item, index) => {
                      const autorizada = item?.authorizedQuantity
                      const quantidade = typeof autorizada === 'number' && autorizada >= 1 ? autorizada : 1
                      setValue(
                        `procedures.${index}.sessionDates`,
                        checked && autorizacao
                          ? proporDatasSessoes(autorizacao, hojeLocalISO(), quantidade)
                          : undefined,
                      )
                    })
                  }}
                />
              }
              label="Registrar sessões realizadas"
            />
          )}
        />
      ) : null}
      {loadingProcedimentos ? (
        <CarregamentoPagina tipo="detalhe" mensagem="Carregando procedimentos do plano..." />
      ) : null}

      {fields.map((field, index) => {
        const selecionados = (proceduresWatch ?? [])
          .map((item, itemIndex) => (itemIndex === index ? undefined : item?.procedureId))
          .filter((id): id is number => typeof id === 'number')
        const opcoes = procedimentosElegiveis.filter(
          (item) => !selecionados.includes(item.id) || item.id === proceduresWatch?.[index]?.procedureId,
        )
        const itemError = errors.procedures?.[index]

        return (
          <Stack key={field.id} spacing={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
            <Controller
              name={`procedures.${index}.procedureId`}
              control={control}
              render={({ field: procedureField }) => (
                <TextField
                  select
                  label="Procedimento"
                  value={procedureField.value ?? ''}
                  onChange={(event) => {
                    const id = Number(event.target.value)
                    procedureField.onChange(id)
                    if (healthPlanId != null) {
                      const proc = opcoes.find((item) => item.id === id)
                      const valor = valorDoPlano(proc, healthPlanId)
                      if (valor != null) setValue(`procedures.${index}.value`, valor)
                    }
                  }}
                  error={Boolean(itemError?.procedureId)}
                  helperText={itemError?.procedureId?.message ?? ' '}
                  sx={{ flex: 1, width: { xs: '100%', sm: 'auto' }, minWidth: 0 }}
                  disabled={opcoes.length === 0 && procedureField.value == null}
                >
                  <MenuItem value="" disabled>
                    Selecione um procedimento
                  </MenuItem>
                  {opcoes.map((item) => {
                    const tiss = healthPlanId != null ? tissCodeDoPlano(item, healthPlanId) : undefined
                    return (
                      <MenuItem key={item.id} value={item.id}>
                        {tiss ? `${item.name} (${tiss})` : item.name}
                      </MenuItem>
                    )
                  })}
                </TextField>
              )}
            />
            <Controller
              name={`procedures.${index}.authorizedQuantity`}
              control={control}
              render={({ field: qtyField }) => (
                <TextField
                  label="Qtd. autorizada"
                  type="number"
                  inputProps={{ min: 1, step: 1 }}
                  value={qtyField.value ?? ''}
                  onChange={(event) => {
                    const next = Number(event.target.value)
                    qtyField.onChange(next)
                  }}
                  error={Boolean(itemError?.authorizedQuantity)}
                  helperText={itemError?.authorizedQuantity?.message ?? ' '}
                  sx={{ width: { xs: '100%', sm: 140 } }}
                />
              )}
            />
            <Controller
              name={`procedures.${index}.value`}
              control={control}
              render={({ field: valueField }) => (
                <CampoValorMoeda
                  label="Valor"
                  value={valueField.value}
                  onChange={valueField.onChange}
                  onBlur={valueField.onBlur}
                  inputRef={valueField.ref}
                  error={Boolean(itemError?.value)}
                  helperText={itemError?.value?.message ?? ' '}
                />
              )}
            />
            <IconButton
              aria-label="Remover procedimento"
              onClick={() => {
                remove(index)
                setSessoesTouched((atual) => {
                  const next = new Set<number>()
                  for (const item of atual) {
                    if (item < index) next.add(item)
                    else if (item > index) next.add(item - 1)
                  }
                  return next
                })
              }}
              disabled={fields.length === 1}
              sx={{ mt: 0.5 }}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>
          {registrarSessoes ? (
            <Controller
              name={`procedures.${index}.sessionDates`}
              control={control}
              render={({ field: datesField }) => (
                <DatasSessoesProcedimento
                  dates={datesField.value ?? []}
                  min={authorizationDate}
                  max={hojeLocalISO()}
                  error={
                    typeof itemError?.sessionDates?.message === 'string'
                      ? itemError.sessionDates.message
                      : undefined
                  }
                  onChange={(dates) => {
                    datesField.onChange(dates)
                    setSessoesTouched((atual) => new Set(atual).add(index))
                  }}
                />
              )}
            />
          ) : null}
          </Stack>
        )
      })}
      <Button
        type="button"
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={() =>
          append({
            procedureId: undefined as unknown as number,
            authorizedQuantity: 1,
            value: undefined as unknown as number,
            ...(getValues('registrarSessoes') && getValues('authorizationDate')
              ? { sessionDates: proporDatasSessoes(getValues('authorizationDate'), hojeLocalISO(), 1) }
              : {}),
          })
        }
        disabled={
          procedimentosElegiveis.length === 0 ||
          fields.length >= procedimentosElegiveis.length ||
          tipoGuiaAtual === 'consulta'
        }
        sx={{ alignSelf: 'flex-start' }}
      >
        Adicionar procedimento
      </Button>

      <Stack spacing={1}>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT_ARQUIVOS_GUIA}
          multiple
          hidden
          onChange={(event) => {
            const lista = event.target.files
            if (!lista || lista.length === 0) return
            const { aceitos, erro } = validarArquivosGuia(arquivos, lista)
            if (aceitos.length > 0) setArquivos((atuais) => [...atuais, ...aceitos])
            setFileError(erro)
            if (fileInputRef.current) fileInputRef.current.value = ''
          }}
        />
        <Button
          type="button"
          variant="outlined"
          startIcon={<AttachFileIcon />}
          onClick={() => fileInputRef.current?.click()}
          disabled={loading || arquivos.length >= GUIDE_DOCUMENT_MAX_FILES}
          sx={{ alignSelf: 'flex-start' }}
        >
          Anexar documento da guia
        </Button>
        <FormHelperText error={Boolean(fileError)}>
          {fileError ??
            `PDF, JPEG ou PNG. Até ${GUIDE_DOCUMENT_MAX_FILES} arquivos de 10 MB cada.`}
        </FormHelperText>
        {arquivos.map((arquivo, indice) => (
          <Stack key={`${arquivo.name}-${arquivo.size}-${indice}`} direction="row" alignItems="center" gap={1}>
            <Typography noWrap title={arquivo.name} sx={{ flex: 1 }}>
              {arquivo.name} ({formatarTamanhoArquivo(arquivo.size)})
            </Typography>
            <IconButton
              aria-label={`Remover ${arquivo.name}`}
              onClick={() => {
                setArquivos((atuais) => atuais.filter((_, i) => i !== indice))
                setFileError(null)
              }}
              disabled={loading}
              size="small"
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>
        ))}
      </Stack>

      <Stack direction="row" spacing={1} justifyContent="flex-end">
        {onCancel ? (
          <Button type="button" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" variant="contained" disabled={loading}>
          {loading ? 'Salvando...' : submitLabel}
        </Button>
      </Stack>
    </Stack>
  )
}
