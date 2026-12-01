import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Alert, Box, Breadcrumbs, Button, Link as MuiLink, MenuItem, Paper, Skeleton, Stack, TextField, Typography } from '@mui/material'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CampoData } from '../components/CampoData'
import { CampoDataHora } from '../components/CampoDataHora'
import { CampoValorMoeda } from '../components/CampoValorMoeda'
import { CarregamentoPagina } from '../components/CarregamentoPagina'
import { adesaoCartaoSchema } from '../schemas/cartao.schema'
import { listarPlanosCartao } from '../services/benefit-plans.service'
import { listarAssinaturasDoPaciente } from '../services/benefit-subscriptions.service'
import { buscarAgendamentoClinico } from '../services/clinical-appointments.service'
import { buscarEntradaFinanceira, criarEntradaParticular, receberAdesaoCartao, receberCompraPacote, receberParcelaCartao } from '../services/financial-entries.service'
import { buscarPaciente } from '../services/patients.service'
import { listarPacotes } from '../services/procedure-packages.service'
import {
  PAYMENT_METHODS, PAYMENT_METHOD_LABELS, origemEntrada,
  type PatientPaymentRequest, type PaymentMethod,
} from '../types/financeiro'
import { aplicarDescontoPercentual } from '../types/pacote'
import { valorParticular } from '../types/procedimento'
import { mensagemErroApi } from '../utils/apiError'
import { hojeLocalISO } from '../utils/dataISO'
import { formatarMoedaBRL, parseValorDecimal } from '../utils/moedaBRL'

type Origem = 'particular' | 'parcela' | 'pacote' | 'cartao'
type Resumo = { titulo: string; bruto: number; desconto: number; itens: string[] }
type Cobranca = {
  paciente: string
  opcoes: (Resumo & { id: number; anuidade?: number })[]
  descontoCartao?: number
}

const colunasRecebimento = {
  display: 'grid',
  alignItems: 'start',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: { xs: 1.5, sm: 2 },
  '@container app-page (min-width: 620px)': {
    gridTemplateColumns: 'minmax(0, 7fr) minmax(236px, 4fr)',
  },
} as const

function novoIdentificadorRecebimento() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

function dataHoraLocal() {
  const agora = new Date()
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

async function carregarCobranca(origem: Origem, id: number): Promise<Cobranca> {
  if (origem === 'particular') {
    const agenda = await buscarAgendamentoClinico(id)
    const itens = agenda.procedures.filter((item) => (item.origin ?? 'private') === 'private')
    if (agenda.status !== 'finished' || !itens.length) {
      throw new Error('Finalize o agendamento com procedimentos particulares antes de receber.')
    }
    const assinaturas = await listarAssinaturasDoPaciente(agenda.patientId)
    return {
      paciente: agenda.patient?.name ?? `Paciente #${agenda.patientId}`,
      descontoCartao: assinaturas.find((item) => item.isCurrent)?.discountPercent ?? 0,
      opcoes: [{
        id,
        titulo: 'Procedimentos particulares',
        bruto: itens.reduce((soma, item) => soma + (valorParticular(item.procedure) ?? 0), 0),
        desconto: 0,
        itens: itens.map((item) => item.procedure?.name ?? `Procedimento #${item.procedureId}`),
      }],
    }
  }

  if (origem === 'parcela') {
    const item = await buscarEntradaFinanceira(id)
    if (item.type !== 'benefit_subscription' || item.status !== 'pending') {
      throw new Error('A parcela precisa estar pendente para receber o pagamento.')
    }
    return {
      paciente: item.benefitSubscription?.patient?.name ?? origemEntrada(item),
      opcoes: [{ id, titulo: origemEntrada(item), bruto: item.amount, desconto: 0, itens: [] }],
    }
  }

  if (origem === 'pacote') {
    const [paciente, pacotes] = await Promise.all([buscarPaciente(id), listarPacotes({ isActive: true })])
    return {
      paciente: paciente.name,
      opcoes: pacotes.map((pacote) => {
        const linhas = pacote.items.map((item) => {
          const valor = parseValorDecimal(item.procedure?.value) || 0
          return {
            bruto: valor * item.quantity,
            liquido: aplicarDescontoPercentual(valor, pacote.discountPercent) * item.quantity,
            descricao: `${item.quantity} × ${item.procedure?.name ?? `Procedimento #${item.procedureId}`}`,
          }
        })
        return {
          id: pacote.id,
          titulo: pacote.name,
          bruto: linhas.reduce((soma, item) => soma + item.bruto, 0),
          desconto: linhas.reduce((soma, item) => soma + item.bruto - item.liquido, 0),
          itens: linhas.map((item) => item.descricao),
        }
      }),
    }
  }

  const [paciente, planos] = await Promise.all([buscarPaciente(id), listarPlanosCartao({ isActive: true })])
  return {
    paciente: paciente.name,
    opcoes: planos.map((plano) => ({
      id: plano.id,
      titulo: plano.name,
      bruto: plano.adhesionFee,
      anuidade: plano.annualPrice,
      desconto: 0,
      itens: [],
    })),
  }
}

export function NovaEntradaFinanceiraPage() {
  const [params] = useSearchParams()
  const origem = params.has('agendamentoId') ? 'particular' : params.has('parcelaId') ? 'parcela' : params.get('origem')
  const id = Number(params.get('agendamentoId') ?? params.get('parcelaId') ?? params.get('pacienteId'))
  if ((origem !== 'particular' && origem !== 'parcela' && origem !== 'pacote' && origem !== 'cartao') ||
      !Number.isSafeInteger(id) || id < 1) {
    return <Alert severity="warning">Abra o recebimento pelo agendamento, cadastro do paciente ou lista de entradas.</Alert>
  }
  return <Recebimento key={`${origem}:${id}`} origem={origem} id={id} />
}

function Recebimento({ origem, id }: { origem: Origem; id: number }) {
  const navigate = useNavigate()
  const [cobranca, setCobranca] = useState<Cobranca>()
  const [opcao, setOpcao] = useState(0)
  const [metodo, setMetodo] = useState<PaymentMethod>('pix')
  const [parcelasCredito, setParcelasCredito] = useState(1)
  const [dataPagamento, setDataPagamento] = useState(dataHoraLocal)
  const [tipoDesconto, setTipoDesconto] = useState<'valor' | 'percentual'>('valor')
  const [desconto, setDesconto] = useState(0)
  const [acrescimo, setAcrescimo] = useState(0)
  const [referencia, setReferencia] = useState('')
  const [conta, setConta] = useState('')
  const [notas, setNotas] = useState('')
  const [vigencia, setVigencia] = useState(hojeLocalISO)
  const [vencimento, setVencimento] = useState(new Date().getDate())
  const [parcelasContrato, setParcelasContrato] = useState(12)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string>()
  const emEnvio = useRef(false)
  const tentativa = useRef<{ dados: string; id: string } | undefined>(undefined)
  const perfil = origem === 'pacote' || origem === 'cartao'
  const voltar = perfil ? `/pacientes/${id}` : origem === 'particular' ? '/clinical-appointments' : '/financeiro/entradas'

  useEffect(() => {
    let ativo = true
    void carregarCobranca(origem, id).then((dados) => {
      if (!ativo) return
      setCobranca(dados)
      if (!perfil) setOpcao(id)
      if (dados.descontoCartao) {
        setTipoDesconto('percentual')
        setDesconto(dados.descontoCartao)
      }
    }).catch((erro: unknown) => {
      if (ativo) setErro(mensagemErroApi(erro, erro instanceof Error ? erro.message : 'Não foi possível carregar a cobrança.'))
    })
    return () => { ativo = false }
  }, [id, origem, perfil])

  const selecionado = cobranca?.opcoes.find((item) => item.id === opcao)
  const anuidade = Math.round((selecionado?.anuidade ?? 0) * 100)
  const parcelasValidas = Number.isInteger(parcelasContrato) && parcelasContrato >= 1 && parcelasContrato <= 36
  const mensalidade = parcelasValidas ? Math.floor(anuidade / parcelasContrato) : 0
  const primeiraMensalidade = parcelasValidas ? anuidade - mensalidade * (parcelasContrato - 1) : 0
  const bruto = Math.round((selecionado?.bruto ?? 0) * 100) + primeiraMensalidade
  const descontoCatalogo = Math.round((selecionado?.desconto ?? 0) * 100)
  const base = bruto - descontoCatalogo
  const descontoCentavos = Math.round(tipoDesconto === 'percentual' ? base * desconto / 100 : desconto * 100)
  const total = base - descontoCentavos + Math.round(acrescimo * 100)
  const descontoValido = Number.isFinite(desconto) && desconto >= 0 && descontoCentavos <= base &&
    (tipoDesconto === 'valor' || desconto <= 100)
  const parcelaValida = metodo !== 'credit' || (Number.isInteger(parcelasCredito) && parcelasCredito >= 1 && parcelasCredito <= 24 && parcelasCredito <= Math.max(total, 1))
  const unidadeCredito = parcelaValida && parcelasCredito > 0 ? Math.floor(total / parcelasCredito) : 0
  const restoCredito = parcelaValida && parcelasCredito > 0 ? total % parcelasCredito : 0
  const adesao = origem === 'cartao' ? adesaoCartaoSchema.safeParse({
    planId: opcao, startsAt: vigencia, billingDay: vencimento, installmentCount: parcelasContrato,
  }) : null
  const podeSalvar = selecionado && dataPagamento && descontoValido && parcelaValida && (!adesao || adesao.success)

  async function confirmar(event: React.FormEvent) {
    event.preventDefault()
    if (!podeSalvar || emEnvio.current) return
    emEnvio.current = true
    setSalvando(true)
    setErro(undefined)
    try {
      const pagamento: PatientPaymentRequest = {
        paymentMethod: metodo,
        expectedAmount: total / 100,
        paidAt: new Date(dataPagamento).toISOString(),
        discountAmount: descontoCentavos / 100,
        surchargeAmount: acrescimo,
        creditInstallmentCount: metodo === 'credit' ? parcelasCredito : undefined,
        paymentReference: referencia.trim() || undefined,
        receivingAccount: conta.trim() || undefined,
        notes: notas.trim() || undefined,
      }
      const dados = JSON.stringify({ pagamento, opcao, adesao: adesao?.data })
      if (tentativa.current?.dados !== dados) tentativa.current = { dados, id: novoIdentificadorRecebimento() }
      pagamento.receiptRequestId = tentativa.current.id

      const entrada = origem === 'particular'
        ? await criarEntradaParticular({ ...pagamento, clinicalAppointmentId: id })
        : origem === 'pacote'
          ? await receberCompraPacote({ ...pagamento, patientId: id, packageId: opcao })
          : origem === 'parcela'
            ? await receberParcelaCartao(id, pagamento)
            : adesao?.success && await receberAdesaoCartao({ ...adesao.data, patientId: id, payment: pagamento })
      if (entrada) navigate(`/financeiro/entradas/${entrada.id}`, { replace: true, state: { pagamentoRegistrado: true } })
    } catch (erro) {
      setErro(mensagemErroApi(erro, 'Não foi possível registrar o pagamento.'))
    } finally {
      emEnvio.current = false
      setSalvando(false)
    }
  }

  const valores = [
    { rotulo: 'Valor bruto', valor: bruto },
    ...(descontoCatalogo > 0 ? [{ rotulo: 'Desconto do pacote', valor: -descontoCatalogo }] : []),
    { rotulo: 'Desconto', valor: descontoCentavos ? -descontoCentavos : 0 },
    { rotulo: 'Acréscimo', valor: Math.round(acrescimo * 100) },
  ]

  return (
    <Stack spacing={2.25}>
      <Stack component="header" direction="row" useFlexGap flexWrap="wrap" gap={1.5} justifyContent="space-between" alignItems="flex-end">
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Breadcrumbs aria-label="Localização" sx={{ fontSize: '0.8125rem' }}>
            <Typography fontSize="inherit" color="text.secondary">Financeiro</Typography>
            <MuiLink component={Link} to="/financeiro/entradas" color="inherit" underline="hover">Entradas</MuiLink>
          </Breadcrumbs>
          <Typography variant="h5">Receber pagamento</Typography>
        </Stack>
        <Button variant="outlined" startIcon={<ArrowBackIcon />} component={Link} to={voltar}>Voltar</Button>
      </Stack>
      {erro && !cobranca && <Alert severity="error">{erro}</Alert>}
      {!cobranca && !erro && (
        <Box sx={colunasRecebimento}>
          <CarregamentoPagina tipo="formulario" mensagem="Carregando dados do pagamento…" />
          <Paper variant="outlined" sx={{ p: 2 }} aria-hidden>
            <Stack spacing={1}>
              <Skeleton width="72%" height={26} />
              <Skeleton width="58%" />
              <Skeleton height={80} />
              <Skeleton variant="rounded" height={44} />
            </Stack>
          </Paper>
        </Box>
      )}
      {cobranca && (
        <Box component="form" onSubmit={confirmar} aria-busy={salvando}>
          <Box component="fieldset" disabled={salvando} sx={{ ...colunasRecebimento, border: 0, p: 0, m: 0, minWidth: 0 }}>
            <Paper component="section" variant="outlined" aria-labelledby="dados-pagamento" sx={{ p: { xs: 1.5, sm: 2, lg: 2.5 }, minWidth: 0, containerType: 'inline-size' }}>
              <Typography variant="h6" id="dados-pagamento" sx={{ mb: 2 }}>Dados do pagamento</Typography>
              <Box sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 1.75,
                '@container (min-width: 350px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
              }}>
                {perfil && (
                  <TextField select disabled={salvando} label={origem === 'pacote' ? 'Pacote' : 'Plano do cartão'} value={opcao || ''}
                    sx={{ gridColumn: '1 / -1' }}
                    onChange={(event) => setOpcao(Number(event.target.value))}>
                    {!cobranca.opcoes.length && <MenuItem disabled value="">Sem opções ativas</MenuItem>}
                    {cobranca.opcoes.map((item) => <MenuItem key={item.id} value={item.id}>{item.titulo}</MenuItem>)}
                  </TextField>
                )}
                {origem === 'cartao' && (
                  <>
                    <CampoData label="Início da vigência" value={vigencia} onChange={setVigencia} sx={{ gridColumn: '1 / -1' }} />
                    <TextField label="Dia de vencimento" type="number" value={vencimento || ''}
                      inputProps={{ min: 1, max: 31 }} onChange={(event) => setVencimento(Number(event.target.value))} />
                    <TextField label="Parcelas da anuidade" type="number" value={parcelasContrato || ''}
                      inputProps={{ min: 1, max: 36 }} onChange={(event) => setParcelasContrato(Number(event.target.value))} />
                  </>
                )}
                {selecionado && (
                  <>
                    <TextField select disabled={salvando} label="Forma de pagamento" value={metodo} onChange={(event) => setMetodo(event.target.value as PaymentMethod)}>
                      {PAYMENT_METHODS.map((meio) => <MenuItem key={meio} value={meio}>{PAYMENT_METHOD_LABELS[meio]}</MenuItem>)}
                    </TextField>
                    <CampoDataHora label="Data do pagamento" value={dataPagamento} onChange={setDataPagamento} />
                    {metodo === 'credit' && (
                      <TextField label="Parcelas na maquininha" type="number" value={parcelasCredito || ''}
                        sx={{ gridColumn: '1 / -1' }}
                        inputProps={{ min: 1, max: 24 }} error={!parcelaValida}
                        helperText={parcelaValida && total >= 0
                          ? restoCredito
                            ? `${restoCredito} × ${formatarMoedaBRL((unidadeCredito + 1) / 100)} e ${parcelasCredito - restoCredito} × ${formatarMoedaBRL(unidadeCredito / 100)}`
                            : `${parcelasCredito} × ${formatarMoedaBRL(unidadeCredito / 100)}`
                          : 'Confira o valor e a quantidade de parcelas.'}
                        onChange={(event) => setParcelasCredito(Number(event.target.value))} />
                    )}
                    <Box sx={{
                      display: 'grid',
                      gridColumn: '1 / -1',
                      gridTemplateColumns: 'minmax(0, 1fr)',
                      gap: 'inherit',
                      '@container (min-width: 350px)': {
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        '& > :last-child': { gridColumn: '1 / -1' },
                      },
                      '@container (min-width: 465px)': {
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        '& > :last-child': { gridColumn: 'auto' },
                      },
                    }}>
                      <TextField select disabled={salvando} label="Tipo de desconto" value={tipoDesconto}
                        onChange={(event) => {
                          setTipoDesconto(event.target.value === 'valor' ? 'valor' : 'percentual')
                          setDesconto(0)
                        }}>
                        <MenuItem value="valor">Em reais</MenuItem>
                        <MenuItem value="percentual">Percentual</MenuItem>
                      </TextField>
                      {tipoDesconto === 'valor'
                        ? <CampoValorMoeda label="Desconto" value={desconto} onChange={(valor) => setDesconto(valor ?? 0)} error={!descontoValido} />
                        : <TextField label="Desconto (%)" type="number" value={desconto}
                          inputProps={{ min: 0, max: 100, step: 0.01 }} error={!descontoValido}
                          onChange={(event) => setDesconto(Number(event.target.value))} />}
                      <CampoValorMoeda label="Acréscimo" value={acrescimo} onChange={(valor) => setAcrescimo(valor ?? 0)} />
                    </Box>
                    <TextField label="Conta de destino (opcional)" value={conta} inputProps={{ maxLength: 120 }}
                      onChange={(event) => setConta(event.target.value)} />
                    <TextField label="Referência (opcional)" value={referencia} inputProps={{ maxLength: 120 }}
                      onChange={(event) => setReferencia(event.target.value)} />
                    <TextField label="Observações" multiline minRows={2} value={notas} sx={{ gridColumn: '1 / -1' }}
                      onChange={(event) => setNotas(event.target.value)} />
                  </>
                )}
              </Box>
            </Paper>

            <Paper component="section" variant="outlined" aria-labelledby="resumo-cobranca" sx={{ p: { xs: 1.5, sm: 2, lg: 2.5 }, minWidth: 0 }}>
              <Stack spacing={1.5}>
                <Typography variant="h6" id="resumo-cobranca">Resumo da cobrança</Typography>
                <Stack spacing={0.5} sx={{ overflowWrap: 'anywhere' }}>
                  <Typography variant="body2" fontWeight={700}>{cobranca.paciente}</Typography>
                  {selecionado && (
                    <>
                      <Typography variant="body2" color="text.secondary">{selecionado.titulo}</Typography>
                      {selecionado.itens.map((item, indice) => <Typography key={indice} variant="body2" color="text.secondary">{item}</Typography>)}
                      {origem === 'cartao' && (
                        <>
                          <Typography variant="body2">Anuidade de {formatarMoedaBRL(anuidade / 100)} e adesão de {formatarMoedaBRL(selecionado.bruto)}.</Typography>
                          {parcelasValidas && parcelasContrato > 1 && (
                            <Typography variant="body2">{parcelasContrato - 1} parcelas futuras de {formatarMoedaBRL(mensalidade / 100)}.</Typography>
                          )}
                        </>
                      )}
                    </>
                  )}
                </Stack>
                {selecionado && (
                  <Stack component="dl" spacing={1} sx={{ m: 0, pt: 1.5, borderTop: 1, borderColor: 'divider', fontVariantNumeric: 'tabular-nums' }}>
                    {valores.map(({ rotulo, valor }) => (
                      <Stack component="div" key={rotulo} direction="row" useFlexGap flexWrap="wrap" gap={0.5} justifyContent="space-between">
                        <Typography component="dt" variant="body2">{rotulo}</Typography>
                        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{formatarMoedaBRL(valor / 100)}</Typography>
                      </Stack>
                    ))}
                    <Stack component="div" direction="row" useFlexGap flexWrap="wrap" gap={0.5} justifyContent="space-between" alignItems="baseline"
                      sx={{ pt: 1.25, borderTop: 1, borderColor: 'divider', color: 'secondary.main' }}>
                      <Typography component="dt" variant="body2" fontWeight={700}>Total a receber</Typography>
                      <Typography component="dd" aria-live="polite" sx={{ m: 0, fontSize: '1.25rem', fontWeight: 700 }}>{formatarMoedaBRL(total / 100)}</Typography>
                    </Stack>
                  </Stack>
                )}
                {erro && <Alert severity="error">{erro}</Alert>}
                <Button type="submit" variant="contained" fullWidth disabled={!podeSalvar || salvando} sx={{ minHeight: 44 }}>
                  {salvando ? 'Registrando…' : 'Confirmar recebimento'}
                </Button>
              </Stack>
            </Paper>
          </Box>
        </Box>
      )}
    </Stack>
  )
}
