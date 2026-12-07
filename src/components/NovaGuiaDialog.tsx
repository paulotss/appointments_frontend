import { Alert, Dialog, DialogContent, DialogTitle, Stack } from '@mui/material'
import { CarregamentoPagina } from './CarregamentoPagina'
import { useEffect, useState } from 'react'
import type { GuiaFormValues } from '../schemas/guia.schema'
import { listarPlanosSaude } from '../services/health-plans.service'
import { buscarGuia, criarGuia, enviarDocumentoGuia } from '../services/insurance-guides.service'
import type { InsuranceGuide } from '../types/guia'
import type { Patient } from '../types/paciente'
import type { HealthPlan } from '../types/planoSaude'
import type { HealthProfessional } from '../types/profissional'
import { mensagemConflitoNumeroGuia, mensagemErroApi } from '../utils/apiError'
import { hojeLocalISO } from '../utils/dataISO'
import { payloadTissGuia } from '../utils/guiaTiss'
import { GuiaForm } from './GuiaForm'

interface NovaGuiaDialogProps {
  open: boolean
  patientId: number
  healthProfessionalId: number
  pacientes: Patient[]
  profissionais: HealthProfessional[]
  onClose: () => void
  onCreated: (guia: InsuranceGuide) => void
}

export function NovaGuiaDialog({
  open,
  patientId,
  healthProfessionalId,
  pacientes,
  profissionais,
  onClose,
  onCreated,
}: NovaGuiaDialogProps) {
  const [planos, setPlanos] = useState<HealthPlan[]>([])
  const [loadingDados, setLoadingDados] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guideNumberError, setGuideNumberError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    async function carregar() {
      setLoadingDados(true)
      setError(null)
      setGuideNumberError(null)
      try {
        setPlanos(await listarPlanosSaude())
      } catch (err) {
        setError(mensagemErroApi(err, 'Não foi possível carregar os planos de saúde.'))
        setPlanos([])
      } finally {
        setLoadingDados(false)
      }
    }
    void carregar()
  }, [open])

  async function onSubmit(values: GuiaFormValues, arquivos: File[]) {
    setSaving(true)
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
      for (const arquivo of arquivos) {
        try {
          await enviarDocumentoGuia(criada.id, arquivo)
        } catch (err) {
          setError(mensagemErroApi(err, `Guia criada, mas não foi possível enviar ${arquivo.name}.`))
        }
      }
      const completa = await buscarGuia(criada.id).catch(() => criada)
      onCreated(completa)
      onClose()
    } catch (err) {
      const conflito = mensagemConflitoNumeroGuia(err)
      if (conflito) setGuideNumberError(conflito)
      setError(mensagemErroApi(err, 'Não foi possível cadastrar a guia.'))
    } finally {
      setSaving(false)
    }
  }

  const faltamPlanos = !loadingDados && planos.length === 0 && error == null

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Nova guia</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {loadingDados ? (
            <CarregamentoPagina tipo="formulario" mensagem="Carregando dados..." />
          ) : null}
          {faltamPlanos ? (
            <Alert severity="warning">Cadastre um plano de saúde antes de criar uma guia.</Alert>
          ) : null}
          {open && !loadingDados && !faltamPlanos ? (
            <GuiaForm
              key={`${patientId}-${healthProfessionalId}`}
              defaultValues={{
                healthPlanId: undefined,
                patientId,
                healthProfessionalId,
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
              pacientes={pacientes}
              profissionais={profissionais}
              planos={planos}
              loading={saving}
              submitLabel="Cadastrar guia"
              patientLocked
              professionalLocked
              guideNumberServerError={guideNumberError}
              onSubmit={(values, arquivos) => void onSubmit(values, arquivos)}
              onCancel={saving ? undefined : onClose}
            />
          ) : null}
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
