import { Link as RouterLink } from 'react-router-dom'
import AddIcon from '@mui/icons-material/Add'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { CarregamentoPagina } from './CarregamentoPagina'
import { useCallback, useEffect, useState } from 'react'
import { CartaoVirtualPainel } from './CartaoVirtualPainel'
import { PacienteBuscaAutocomplete } from './PacienteBuscaAutocomplete'
import {
  adicionarDependente,
  anotarBeneficio,
  cancelarAssinatura,
  listarAssinaturasDoPaciente,
  removerDependente,
} from '../services/benefit-subscriptions.service'
import {
  BENEFIT_SUBSCRIPTION_STATUS_LABELS,
  type BenefitSubscription,
} from '../types/cartao'
import type { CartaoVirtualDados } from '../utils/cartaoVirtual'
import type { Patient } from '../types/paciente'
import { FINANCIAL_ENTRY_STATUS_LABELS } from '../types/financeiro'
import { mensagemErroApi } from '../utils/apiError'
import { formatarDataISO } from '../utils/dataISO'
import { formatarMoedaBRL } from '../utils/moedaBRL'

interface PacienteCartaoSecaoProps {
  patientId: number
}

function corStatus(status: BenefitSubscription['status']) {
  if (status === 'active') return 'success'
  return 'default'
}

function dadosCartao(
  assinatura: BenefitSubscription,
  pessoa: { name: string; cpf: string | null } | undefined,
  patientId: number,
): CartaoVirtualDados {
  return {
    nome: pessoa?.name ?? `Paciente #${patientId}`,
    cpf: pessoa?.cpf ?? null,
    cardNumber: assinatura.cardNumber,
    expiresAt: assinatura.expiresAt,
  }
}

export function PacienteCartaoSecao({ patientId }: PacienteCartaoSecaoProps) {
  const [assinaturas, setAssinaturas] = useState<BenefitSubscription[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [dependente, setDependente] = useState<Patient | null>(null)
  const [nota, setNota] = useState<Record<number, string>>({})
  const [cartao, setCartao] = useState<CartaoVirtualDados | null>(null)

  const carregar = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setAssinaturas(await listarAssinaturasDoPaciente(patientId))
    } catch (err) {
      setError(mensagemErroApi(err, 'Não foi possível carregar o cartão do paciente.'))
    } finally {
      setLoading(false)
    }
  }, [patientId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function cancelar(item: BenefitSubscription) {
    const confirmou = window.confirm(
      `Cancelar o cartão ${item.cardNumber}? Parcelas pendentes serão canceladas. As pagas permanecem.`,
    )
    if (!confirmou) return
    setError(null)
    setSuccess(null)
    try {
      await cancelarAssinatura(item.id)
      setSuccess('Adesão cancelada.')
      await carregar()
    } catch (err) {
      setError(mensagemErroApi(err, 'Não foi possível cancelar a adesão.'))
    }
  }

  async function incluirDependente(subscriptionId: number) {
    if (!dependente) return
    setError(null)
    setSuccess(null)
    try {
      await adicionarDependente(subscriptionId, dependente.id)
      setDependente(null)
      setSuccess('Dependente incluído. As parcelas já geradas não mudam.')
      await carregar()
    } catch (err) {
      setError(mensagemErroApi(err, 'Não foi possível incluir o dependente.'))
    }
  }

  async function excluirDependente(subscriptionId: number, dependentPatientId: number) {
    setError(null)
    setSuccess(null)
    try {
      await removerDependente(subscriptionId, dependentPatientId)
      setSuccess('Dependente removido.')
      await carregar()
    } catch (err) {
      setError(mensagemErroApi(err, 'Não foi possível remover o dependente.'))
    }
  }

  async function salvarNota(subscriptionId: number, entitlementId: number) {
    const texto = nota[entitlementId]?.trim()
    if (!texto) return
    setError(null)
    setSuccess(null)
    try {
      await anotarBeneficio(subscriptionId, entitlementId, texto)
      setNota((atual) => ({ ...atual, [entitlementId]: '' }))
      setSuccess('Anotação registrada.')
      await carregar()
    } catch (err) {
      setError(mensagemErroApi(err, 'Não foi possível salvar a anotação.'))
    }
  }

  const vigente = assinaturas.some((item) => item.isCurrent)

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography variant="subtitle1" fontWeight={700}>
          Cartão de benefícios
        </Typography>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon />}
          disabled={vigente}
          component={RouterLink}
          to={`/financeiro/receber?pacienteId=${patientId}&origem=cartao`}
        >
          Aderir
        </Button>
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {success ? <Alert severity="success">{success}</Alert> : null}
      {loading ? (
        <CarregamentoPagina tipo="detalhe" mensagem="Carregando cartão..." />
      ) : null}
      {!loading && assinaturas.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Nenhuma assinatura.
        </Typography>
      ) : null}
      {assinaturas.map((assinatura) => {
        const titular = assinatura.patientId === patientId
        return (
          <Accordion
            key={assinatura.id}
            disableGutters
            elevation={0}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              overflow: 'hidden',
              '&:before': { display: 'none' },
              '&.Mui-expanded': { margin: 0 },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                gap={1}
                sx={{ width: '100%', pr: 1 }}
              >
                <Typography variant="subtitle2">
                  {assinatura.plan?.name ?? `Plano #${assinatura.planId}`} · {assinatura.cardNumber}
                </Typography>
                <Chip
                  size="small"
                  label={
                    assinatura.isCurrent
                      ? 'Vigente'
                      : BENEFIT_SUBSCRIPTION_STATUS_LABELS[assinatura.status]
                  }
                  color={assinatura.isCurrent ? 'success' : corStatus(assinatura.status)}
                />
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
            <Stack spacing={1}>
            <Typography variant="body2" color="text.secondary">
              {titular ? 'Titular' : 'Dependente'} · {formatarDataISO(assinatura.startsAt)} a{' '}
              {formatarDataISO(assinatura.expiresAt)}
              {assinatura.discountPercent != null
                ? ` · desconto de ${assinatura.discountPercent}% no particular`
                : ''}
            </Typography>
            {assinatura.isCurrent ? (
              <Button
                size="small"
                variant="outlined"
                onClick={() =>
                  setCartao(
                    dadosCartao(
                      assinatura,
                      titular
                        ? assinatura.patient
                        : assinatura.dependents.find((item) => item.patientId === patientId)?.patient,
                      patientId,
                    ),
                  )
                }
              >
                Gerar cartão
              </Button>
            ) : null}
            {assinatura.dependents.length > 0 ? (
              <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                {assinatura.dependents.map((item) => (
                  <Stack key={item.id} direction="row" alignItems="center" gap={0.5}>
                    <Chip
                      size="small"
                      label={item.patient?.name ?? `Paciente #${item.patientId}`}
                      onDelete={
                        titular && assinatura.isCurrent
                          ? () => void excluirDependente(assinatura.id, item.patientId)
                          : undefined
                      }
                    />
                    {titular && assinatura.isCurrent ? (
                      <Button
                        size="small"
                        onClick={() => setCartao(dadosCartao(assinatura, item.patient, item.patientId))}
                      >
                        Cartão
                      </Button>
                    ) : null}
                  </Stack>
                ))}
              </Stack>
            ) : null}
            {titular && assinatura.isCurrent ? (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                <PacienteBuscaAutocomplete
                  value={dependente}
                  onChange={setDependente}
                  label="Novo dependente"
                  size="small"
                  sx={{ minWidth: 240 }}
                />
                <Button
                  size="small"
                  disabled={dependente == null}
                  onClick={() => void incluirDependente(assinatura.id)}
                >
                  Incluir
                </Button>
              </Stack>
            ) : null}
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Benefício</TableCell>
                  <TableCell align="right">Saldo</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {assinatura.entitlements.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Typography variant="body2">{item.title}</Typography>
                      {item.kind === 'quota' ? (
                        <Typography variant="caption" color="text.secondary">
                          {(item.procedures ?? [])
                            .map((proc) => proc.procedure?.name ?? `#${proc.procedureId}`)
                            .join(', ')}
                        </Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Desconto de {item.discountPercent}%
                        </Typography>
                      )}
                      {item.notes.length > 0 ? (
                        <Typography variant="caption" display="block" color="text.secondary">
                          {item.notes[0]?.description}
                        </Typography>
                      ) : null}
                      {titular ? (
                        <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                          <TextField
                            size="small"
                            placeholder="Anotação"
                            value={nota[item.id] ?? ''}
                            onChange={(event) =>
                              setNota((atual) => ({ ...atual, [item.id]: event.target.value }))
                            }
                          />
                          <Button size="small" onClick={() => void salvarNota(assinatura.id, item.id)}>
                            Anotar
                          </Button>
                        </Stack>
                      ) : null}
                    </TableCell>
                    <TableCell align="right">
                      {item.kind === 'quota'
                        ? `${item.remainingQuantity ?? 0} de ${item.quantity ?? 0}`
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {titular && assinatura.financialEntries.length > 0 ? (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Parcela</TableCell>
                    <TableCell>Vencimento</TableCell>
                    <TableCell align="right">Valor</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Ações</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {assinatura.financialEntries.map((parcela) => (
                    <TableRow key={parcela.id}>
                      <TableCell>{parcela.installmentNumber ?? parcela.id}</TableCell>
                      <TableCell>{formatarDataISO(parcela.dueDate)}</TableCell>
                      <TableCell align="right">{formatarMoedaBRL(parcela.amount)}</TableCell>
                      <TableCell>{FINANCIAL_ENTRY_STATUS_LABELS[parcela.status]}</TableCell>
                      <TableCell align="right">
                        {parcela.status === 'pending' && (
                          <Button component={RouterLink} to={`/financeiro/receber?parcelaId=${parcela.id}`} size="small">
                            Receber
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
            {titular && assinatura.status === 'active' ? (
              <Button
                size="small"
                color="error"
                onClick={() => void cancelar(assinatura)}
                sx={{ alignSelf: 'flex-start' }}
              >
                Cancelar adesão
              </Button>
            ) : null}
            </Stack>
            </AccordionDetails>
          </Accordion>
        )
      })}

      <CartaoVirtualPainel open={cartao != null} dados={cartao} onClose={() => setCartao(null)} />
    </Stack>
  )
}
