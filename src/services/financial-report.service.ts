import { z } from 'zod'
import {
  FINANCIAL_ENTRY_TYPES,
  PAYABLE_KINDS,
  PAYMENT_METHODS,
  type FinancialEntryType,
  type PaymentMethod,
} from '../types/financeiro'
import { apiClient } from './apiClient'

const dataRelatorio = z.iso.date()
const centavos = z.number().int()
const linhaFinanceira = z.object({
  id: z.number().int(),
  competence: dataRelatorio,
  paid: dataRelatorio.nullable(),
  due: dataRelatorio.nullable(),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable(),
  balance: centavos,
})
const relatorioFinanceiro = z.object({
  from: dataRelatorio,
  to: dataRelatorio,
  today: dataRelatorio,
  previous: z.object({
    from: dataRelatorio,
    to: dataRelatorio,
    received: centavos,
    disbursed: centavos,
  }),
  receipts: z.array(linhaFinanceira.extend({
    category: z.enum(FINANCIAL_ENTRY_TYPES),
    gross: centavos,
    deductions: centavos,
    surcharge: centavos,
    received: centavos,
    settlementDifference: centavos,
  })),
  expenses: z.array(linhaFinanceira.extend({
    category: z.enum(PAYABLE_KINDS),
    estimatedCompetence: z.boolean(),
    amount: centavos,
    disbursed: centavos,
  })),
})

export type FinancialReport = z.infer<typeof relatorioFinanceiro>

export interface FinancialReportFilters {
  from: string
  to: string
  origin?: FinancialEntryType
  paymentMethod?: PaymentMethod
}

export class InvalidFinancialReportError extends Error {
  constructor() {
    super('Resposta inválida do servidor para o relatório financeiro. Confira se a API está atualizada e tente novamente.')
  }
}

export async function buscarRelatorioFinanceiro(params: FinancialReportFilters): Promise<FinancialReport> {
  const { data } = await apiClient.get<unknown>('/financial-entries/report', { params })
  const resultado = relatorioFinanceiro.safeParse(data)
  if (!resultado.success) throw new InvalidFinancialReportError()
  return resultado.data
}
