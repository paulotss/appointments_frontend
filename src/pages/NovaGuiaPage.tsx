import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Alert, Button, Paper, Stack, Typography } from '@mui/material'
import { CarregamentoPagina } from '../components/CarregamentoPagina'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GuiaForm } from '../components/GuiaForm'
import type { GuiaFormValues } from '../schemas/guia.schema'
import { listarPlanosSaude } from '../services/health-plans.service'
import { criarGuia, enviarDocumentoGuia } from '../services/insurance-guides.service'
import type { HealthPlan } from '../types/planoSaude'
import { mensagemConflitoNumeroGuia, mensagemErroApi } from '../utils/apiError'
import { hojeLocalISO } from '../utils/dataISO'
import { payloadTissGuia } from '../utils/guiaTiss'

export function NovaGuiaPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [loadingDados, setLoadingDados] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [planos, setPlanos] = useState<HealthPlan[]>([])
  const [formKey, setFormKey] = useState(0)
  const [guideNumberError, setGuideNumberError] = useState<string | null>(null)

  const faltamDependencias = !loadingDados && planos.length === 0

  useEffect(() => {
    async function carregarDados() {
      setLoadingDados(true)
      setError(null)
      try {
        setPlanos(await listarPlanosSaude())
      } catch (err) {
        setError(mensagemErroApi(err, 'Não foi possível carregar os dados da guia.'))
      } finally {
        setLoadingDados(false)
      }
    }

    void carregarDados()
  }, [])

  async function onSubmit(values: GuiaFormValues, arquivos: File[]) {
    setLoading(true)
    setError(null)
    setGuideNumberError(null)
    try {
      const criada = await criarGuia({
        healthPlanId: values.healthPlanId,
        patientId: values.patientId,
        healthProfessionalId: values.healthProfessionalId,
        authorizationDate: values.authorizationDate,
        expirationDate: values.expirationDate,
        status: values.status,
        guideNumber: values.guideNumber,
        operatorGuideNumber: values.operatorGuideNumber || null,
        ...(values.authorizationPassword?.trim()
          ? { authorizationPassword: values.authorizationPassword.trim() }
          : {}),
        participationDegree: values.participationDegree,
        ...payloadTissGuia(values),
        procedures: values.procedures.map((item) => ({
          procedureId: item.procedureId,
          authorizedQuantity: item.authorizedQuantity,
          value: item.value,
          ...(values.registrarSessoes && item.sessionDates?.length
            ? { sessionDates: item.sessionDates }
            : {}),
        })),
      })
      const falhas: string[] = []
      for (const arquivo of arquivos) {
        try {
          await enviarDocumentoGuia(criada.id, arquivo)
        } catch (err) {
          falhas.push(mensagemErroApi(err, `Não foi possível enviar ${arquivo.name}.`))
        }
      }
      setFormKey((prev) => prev + 1)
      navigate('/guias', {
        replace: true,
        ...(falhas.length > 0
          ? { state: { warning: `Guia cadastrada, mas houve falha no envio dos documentos: ${falhas.join(' ')}` } }
          : {}),
      })
    } catch (err) {
      const conflito = mensagemConflitoNumeroGuia(err)
      if (conflito) setGuideNumberError(conflito)
      setError(mensagemErroApi(err, 'Não foi possível cadastrar a guia.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2} flexWrap="wrap">
        <Typography variant="h5" fontWeight={700}>
          Nova guia
        </Typography>
        <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={() => navigate('/guias')}>
          Voltar para tabela
        </Button>
      </Stack>

      {error ? <Alert severity="error">{error}</Alert> : null}

      {loadingDados ? (
        <CarregamentoPagina tipo="formulario" mensagem="Carregando dados..." />
      ) : null}

      {faltamDependencias ? (
        <Alert severity="warning">Cadastre um plano de saúde antes de criar uma guia.</Alert>
      ) : null}

      {!loadingDados && !faltamDependencias ? (
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <GuiaForm
            key={formKey}
            defaultValues={{
              healthPlanId: undefined,
              patientId: undefined,
              healthProfessionalId: undefined,
              status: 'pending',
              guideNumber: '',
              operatorGuideNumber: '',
              authorizationPassword: '',
              participationDegree: '12',
              authorizationDate: hojeLocalISO(),
              expirationDate: '',
              registrarSessoes: false,
              procedures: [{ procedureId: undefined, authorizedQuantity: 1, value: undefined }],
            }}
            pacientes={[]}
            profissionais={[]}
            planos={planos}
            loading={loading}
            submitLabel="Cadastrar guia"
            guideNumberServerError={guideNumberError}
            onSubmit={(values, arquivos) => void onSubmit(values, arquivos)}
          />
        </Paper>
      ) : null}
    </Stack>
  )
}
