import {
  Alert, Button, MenuItem, Paper, Stack, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography,
} from '@mui/material'
import { CarregamentoPagina } from '../components/CarregamentoPagina'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CampoData } from '../components/CampoData'
import {
  buscarRelatorioFinanceiro, InvalidFinancialReportError, type FinancialReport, type FinancialReportFilters,
} from '../services/financial-report.service'
import {
  FINANCIAL_ENTRY_TYPE_LABELS, FINANCIAL_ENTRY_TYPES, PAYABLE_KIND_LABELS,
  PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type FinancialEntryType, type PaymentMethod,
} from '../types/financeiro'
import { mensagemErroApi } from '../utils/apiError'
import { formatarDataISO } from '../utils/dataISO'
import { formatarMoedaBRL } from '../utils/moedaBRL'

type Linha = {
  data: string | null
  categoria: string
  valor: number
  id: number
  destino: string
}

const moeda = (centavos: number) => formatarMoedaBRL(centavos / 100)
const somar = (linhas: Linha[]) => linhas.reduce((total, linha) => total + linha.valor, 0)

function valores(relatorio: FinancialReport) {
  const noPeriodo = (data: string | null) => data !== null && data >= relatorio.from && data <= relatorio.to
  const entradas = relatorio.receipts.map((item) => ({
    ...item, categoria: FINANCIAL_ENTRY_TYPE_LABELS[item.category], destino: `/financeiro/entradas/${item.id}`,
  }))
  const saidas = relatorio.expenses.map((item) => ({
    ...item, categoria: PAYABLE_KIND_LABELS[item.category], destino: `/financeiro/pagamentos/${item.id}`,
  }))
  const receitas = entradas.filter((item) => noPeriodo(item.competence))
  const despesas = saidas.filter((item) => noPeriodo(item.competence))
  const recebido = entradas.filter((item) => noPeriodo(item.paid))
    .map((item) => ({ ...item, data: item.paid, valor: item.received }))
  const pago = saidas.filter((item) => noPeriodo(item.paid))
    .map((item) => ({ ...item, data: item.paid, valor: -item.disbursed }))
  const receber = entradas.filter((item) => item.balance > 0)
    .map((item) => ({ ...item, data: item.due, valor: item.balance }))
  const pagar = saidas.filter((item) => item.balance > 0)
    .map((item) => ({ ...item, data: item.due, valor: -item.balance }))
  const movimento = [...recebido, ...pago]
  const abertos = [...receber, ...pagar]
  const projetados = abertos.filter((item) => noPeriodo(item.data) && item.data! >= relatorio.today)
  const diferencasConvenio = entradas.filter((item) => noPeriodo(item.paid) && item.settlementDifference > 0)
    .map((item) => ({ ...item, data: item.paid, valor: item.settlementDifference }))

  return {
    receitas, despesas, recebido, pago, receber, pagar, movimento, abertos, projetados, diferencasConvenio,
    vencidos: abertos.filter((item) => item.data && item.data < relatorio.today),
    receitaBruta: receitas.reduce((total, item) => total + item.gross, 0),
    deducoes: receitas.reduce((total, item) => total + item.deductions, 0),
    acrescimos: receitas.reduce((total, item) => total + item.surcharge, 0),
    despesasEstimada: despesas.filter((item) => item.estimatedCompetence).length,
    custos: despesas.reduce((total, item) => total + item.amount, 0),
  }
}

function Indicadores({ itens }: { itens: [string, number][] }) {
  return (
    <Stack direction="row" flexWrap="wrap" gap={1.5}>
      {itens.map(([titulo, valor]) => (
        <Paper key={titulo} variant="outlined" sx={{ p: 2, flex: '1 1 180px' }}>
          <Typography color="text.secondary" variant="body2">{titulo}</Typography>
          <Typography variant="h6" fontWeight={700}>{moeda(valor)}</Typography>
        </Paper>
      ))}
    </Stack>
  )
}

function Movimentos({ titulo, linhas }: { titulo: string; linhas: Linha[] }) {
  const ordenadas = [...linhas].sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'))
  return (
    <Stack spacing={1}>
      <Typography variant="h6">{titulo}</Typography>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label={titulo}>
          <TableHead>
            <TableRow>
              <TableCell>Data</TableCell><TableCell>Categoria</TableCell>
              <TableCell>Lançamento</TableCell><TableCell align="right">Valor</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ordenadas.map((linha) => (
              <TableRow key={`${linha.destino}:${linha.categoria}`}>
                <TableCell>{linha.data ? formatarDataISO(linha.data) : 'Sem vencimento'}</TableCell>
                <TableCell>{linha.categoria}</TableCell>
                <TableCell><Link to={linha.destino}>#{linha.id}</Link></TableCell>
                <TableCell align="right">{moeda(linha.valor)}</TableCell>
              </TableRow>
            ))}
            {!ordenadas.length && <TableRow><TableCell colSpan={4}>Nenhum lançamento.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  )
}

function CaixaPorDia({ linhas }: { linhas: Linha[] }) {
  const porDia = new Map<string, { entradas: number; saidas: number }>()
  for (const linha of linhas) {
    if (!linha.data) continue
    const dia = porDia.get(linha.data) ?? { entradas: 0, saidas: 0 }
    if (linha.valor >= 0) dia.entradas += linha.valor
    else dia.saidas -= linha.valor
    porDia.set(linha.data, dia)
  }

  if (!porDia.size) return null
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Caixa por dia">
        <TableHead>
          <TableRow>
            <TableCell>Dia</TableCell>
            <TableCell align="right">Entradas</TableCell>
            <TableCell align="right">Saídas</TableCell>
            <TableCell align="right">Variação</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {[...porDia].sort(([a], [b]) => a.localeCompare(b)).map(([data, dia]) => (
            <TableRow key={data}>
              <TableCell>{formatarDataISO(data)}</TableCell>
              <TableCell align="right">{moeda(dia.entradas)}</TableCell>
              <TableCell align="right">{moeda(dia.saidas)}</TableCell>
              <TableCell align="right">{moeda(dia.entradas - dia.saidas)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

function exportar(titulo: string, linhas: Linha[]) {
  const csv = [
    'Data;Categoria;Lancamento;Valor',
    ...linhas.map((item) =>
      `${item.data ?? ''};${item.categoria};${item.id};${(item.valor / 100).toFixed(2).replace('.', ',')}`),
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${titulo}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const periodoInicial = { from: `${hoje.slice(0, 7)}-01`, to: hoje }

export function RelatoriosFinanceirosPage() {
  const [filtros, setFiltros] = useState<FinancialReportFilters>(periodoInicial)
  const [consulta, setConsulta] = useState<FinancialReportFilters>(periodoInicial)
  const [relatorio, setRelatorio] = useState<FinancialReport>()
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string>()
  const [aba, setAba] = useState(0)

  useEffect(() => {
    let ativo = true
    void buscarRelatorioFinanceiro(consulta).then((dados) => {
      if (ativo) setRelatorio(dados)
    }).catch((erro: unknown) => {
      if (ativo) {
        setErro(erro instanceof InvalidFinancialReportError
          ? erro.message
          : mensagemErroApi(erro, 'Não foi possível carregar o relatório.'))
      }
    }).finally(() => {
      if (ativo) setLoading(false)
    })
    return () => { ativo = false }
  }, [consulta])

  const total = relatorio && valores(relatorio)
  const dreLinhas = total ? [
    ...total.receitas.map((item) => ({
      ...item, data: item.competence, valor: item.gross - item.deductions + item.surcharge,
    })),
    ...total.despesas.map((item) => ({ ...item, data: item.competence, valor: -item.amount })),
    ...total.diferencasConvenio.map((item) => ({ ...item, categoria: 'Diferença na baixa de convênio', valor: -item.valor })),
  ] : []
  const csvLinhas = total ? [total.movimento, dreLinhas, [...total.movimento, ...total.projetados], total.abertos][aba] : []

  return (
    <Stack spacing={2.5}>
      <Typography variant="h5" fontWeight={700}>Relatórios financeiros</Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack component="form" direction="row" gap={1.5} flexWrap="wrap" alignItems="center" onSubmit={(event) => {
          event.preventDefault()
          setErro(undefined)
          setRelatorio(undefined)
          setLoading(true)
          setConsulta({ ...filtros })
        }}>
          <CampoData label="De" value={filtros.from} onChange={(from) => setFiltros({ ...filtros, from })} />
          <CampoData label="Até" value={filtros.to} onChange={(to) => setFiltros({ ...filtros, to })} />
          <TextField select label="Origem da receita" value={filtros.origin ?? ''} sx={{ minWidth: 175 }}
            onChange={(event) => setFiltros({ ...filtros, origin: event.target.value as FinancialEntryType || undefined })}>
            <MenuItem value="">Todas</MenuItem>
            {FINANCIAL_ENTRY_TYPES.map((tipo) => <MenuItem key={tipo} value={tipo}>{FINANCIAL_ENTRY_TYPE_LABELS[tipo]}</MenuItem>)}
          </TextField>
          {aba === 2 && (
            <TextField select label="Meio de pagamento" value={filtros.paymentMethod ?? ''} sx={{ minWidth: 175 }}
              onChange={(event) => setFiltros({ ...filtros, paymentMethod: event.target.value as PaymentMethod || undefined })}>
              <MenuItem value="">Todos</MenuItem>
              {PAYMENT_METHODS.map((meio) => <MenuItem key={meio} value={meio}>{PAYMENT_METHOD_LABELS[meio]}</MenuItem>)}
            </TextField>
          )}
          <Button type="submit" variant="contained" disabled={loading || !filtros.from || !filtros.to || filtros.from > filtros.to}>Aplicar</Button>
          <Button disabled={!csvLinhas.length} onClick={() => exportar(`financeiro-${consulta.from}-${consulta.to}`, csvLinhas)}>Exportar CSV</Button>
        </Stack>
      </Paper>
      <Tabs value={aba} onChange={(_, valor: number) => {
        setAba(valor)
        if (valor !== 2 && (consulta.paymentMethod || filtros.paymentMethod)) {
          setFiltros((atual) => ({ ...atual, paymentMethod: undefined }))
          if (consulta.paymentMethod) {
            setLoading(true)
            setErro(undefined)
            setRelatorio(undefined)
            setConsulta({ ...consulta, paymentMethod: undefined })
          }
        }
      }} variant="scrollable" aria-label="Visões do relatório">
        <Tab label="Resumo" />
        <Tab label="DRE gerencial" />
        <Tab label="Fluxo de caixa" />
        <Tab label="Contas em aberto" />
      </Tabs>
      {loading && <CarregamentoPagina mensagem="Carregando relatório financeiro…" />}
      {erro && <Alert severity="error">{erro}</Alert>}
      {total && relatorio && (
        <>
          <Typography color="text.secondary" variant="body2">
            Período de {formatarDataISO(relatorio.from)} a {formatarDataISO(relatorio.to)}
          </Typography>
          {consulta.origin && <Alert severity="info">O filtro de origem se aplica às receitas. As despesas exibem o total da clínica.</Alert>}
          {aba === 0 && (
            <>
              <Indicadores itens={[
                ['Recebimentos registrados', somar(total.recebido)], ['Pagamentos registrados', -somar(total.pago)],
                ['Movimento líquido', somar(total.movimento)], ['Total a receber', somar(total.receber)], ['Total a pagar', -somar(total.pagar)],
              ]} />
              <Typography color="text.secondary" variant="body2">
                De {formatarDataISO(relatorio.previous.from)} a {formatarDataISO(relatorio.previous.to)}, foram
                registrados {moeda(relatorio.previous.received)} em recebimentos e {moeda(relatorio.previous.disbursed)} em pagamentos.
              </Typography>
              <Movimentos titulo="Diferenças em convênios baixados no período" linhas={total.diferencasConvenio} />
            </>
          )}
          {aba === 1 && (
            <>
              <Alert severity="info">
                Competência gerencial estimada pelo atendimento particular, venda do pacote, vencimento do cartão,
                faturamento do convênio e competência informada nas despesas. Diferenças de convênio entram na data da baixa. Revise os critérios de reconhecimento de receita com a contabilidade.
              </Alert>
              <Indicadores itens={[
                ['Receita bruta', total.receitaBruta], ['Descontos', total.deducoes],
                ['Acréscimos', total.acrescimos], ['Diferenças nas baixas de convênio', somar(total.diferencasConvenio)],
                ['Receita líquida', total.receitaBruta - total.deducoes + total.acrescimos - somar(total.diferencasConvenio)],
                ['Custos e despesas cadastrados', total.custos], ['Resultado gerencial', somar(dreLinhas)],
              ]} />
              {total.despesasEstimada > 0 && (
                <Alert severity="warning">{total.despesasEstimada} despesa(s) usam a data de cadastro como competência.</Alert>
              )}
              <Movimentos titulo="Composição do resultado" linhas={dreLinhas} />
            </>
          )}
          {aba === 2 && (
            <>
              <Alert severity="info">
                O realizado usa a data registrada na baixa. Nos cartões, confira os repasses com a adquirente.
                O relatório mostra a variação no período, pois o sistema ainda não tem saldo bancário de abertura.
              </Alert>
              <Indicadores itens={[
                ['Entradas registradas', somar(total.recebido)], ['Saídas registradas', -somar(total.pago)],
                ['Variação registrada', somar(total.movimento)], ['Variação prevista por vencimento', somar(total.projetados)],
              ]} />
              <CaixaPorDia linhas={total.movimento} />
              <Movimentos titulo="Movimentos registrados" linhas={total.movimento} />
              <Movimentos titulo="Vencimentos previstos no período" linhas={total.projetados} />
            </>
          )}
          {aba === 3 && (
            <>
              <Alert severity="info">Posição atual de todos os títulos em aberto. Inclui títulos sem vencimento informado.</Alert>
              <Indicadores itens={[
                ['A receber', somar(total.receber)], ['A pagar', -somar(total.pagar)],
                ['Recebimentos em atraso', somar(total.vencidos.filter((item) => item.valor > 0))],
                ['Pagamentos em atraso', -somar(total.vencidos.filter((item) => item.valor < 0))],
              ]} />
              <Movimentos titulo="A receber" linhas={total.receber} />
              <Movimentos titulo="A pagar" linhas={total.pagar} />
            </>
          )}
        </>
      )}
    </Stack>
  )
}
