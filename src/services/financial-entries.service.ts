import type { CreatePatientPackageRequest } from '../types/pacote'
import type { CreateBenefitSubscriptionRequest } from '../types/cartao'
import type { PatientPaymentRequest } from '../types/financeiro'
import type { ListEnvelope } from '../types/listEnvelope'
import {
  mapMoney,
  type CreatePrivateFinancialEntryRequest,
  type FinancialEntry,
  type FinancialEntryItem,
  type FinancialEntryListCounts,
  type ListarFinancialEntriesParams,
} from '../types/financeiro'
import { isoDatePrefix } from '../utils/dataISO'
import { apiClient } from './apiClient'

const META_VAZIA = { page: 1, limit: 50, total: 0, totalPages: 1 }
const COUNTS_VAZIOS: FinancialEntryListCounts = { amount: 0, receivedAmount: 0 }

interface BackendRef {
  id: number
  name: string
}

interface BackendEntryItem {
  id: number
  financialEntryId: number
  procedureId: number
  quantity: number
  unitValue: string | number
  description: string
  procedure?: BackendRef
}

interface BackendAppointment {
  id: number
  patientId: number
  healthProfessionalId: number
  patient?: BackendRef
  healthProfessional?: BackendRef
}

interface BackendBatch {
  id: number
  healthPlanId: number
  batchNumber?: string
  healthPlan?: BackendRef
}

interface BackendFinancialEntry {
  id: number
  type: FinancialEntry['type']
  status: FinancialEntry['status']
  grossAmount: string | number
  discountAmount: string | number
  surchargeAmount: string | number
  amount: string | number
  receivedAmount: string | number
  paymentMethod: FinancialEntry['paymentMethod']
  paymentReference?: string | null
  receivingAccount?: string | null
  creditInstallmentCount?: number | null
  paidAt: string | null
  notes: string | null
  clinicalAppointmentId: number | null
  billingBatchId: number | null
  patientPackageId: number | null
  benefitSubscriptionId?: number | null
  dueDate?: string | null
  installmentNumber?: number | null
  createdAt: string
  items?: BackendEntryItem[]
  clinicalAppointment?: BackendAppointment | null
  billingBatch?: BackendBatch | null
  patientPackage?: {
    id: number
    patient?: BackendRef
    package?: BackendRef
  } | null
  benefitSubscription?: {
    id: number
    cardNumber: string
    patient?: BackendRef
    plan?: BackendRef
  } | null
}

function mapItem(item: BackendEntryItem): FinancialEntryItem {
  return {
    id: item.id,
    financialEntryId: item.financialEntryId,
    procedureId: item.procedureId,
    quantity: item.quantity,
    unitValue: mapMoney(item.unitValue),
    description: item.description,
    procedure: item.procedure,
  }
}

export function mapBackendFinancialEntry(item: BackendFinancialEntry): FinancialEntry {
  return {
    id: item.id,
    type: item.type,
    status: item.status,
    grossAmount: mapMoney(item.grossAmount),
    discountAmount: mapMoney(item.discountAmount),
    surchargeAmount: mapMoney(item.surchargeAmount),
    amount: mapMoney(item.amount),
    receivedAmount: mapMoney(item.receivedAmount),
    paymentMethod: item.paymentMethod ?? null,
    paymentReference: item.paymentReference ?? null,
    receivingAccount: item.receivingAccount ?? null,
    creditInstallmentCount: item.creditInstallmentCount ?? null,
    paidAt: item.paidAt,
    notes: item.notes ?? null,
    clinicalAppointmentId: item.clinicalAppointmentId ?? null,
    billingBatchId: item.billingBatchId ?? null,
    patientPackageId: item.patientPackageId ?? null,
    benefitSubscriptionId: item.benefitSubscriptionId ?? null,
    dueDate: item.dueDate ?? null,
    installmentNumber: item.installmentNumber ?? null,
    createdAt: item.createdAt,
    items: (item.items ?? []).map(mapItem),
    clinicalAppointment: item.clinicalAppointment ?? null,
    billingBatch: item.billingBatch ?? null,
    patientPackage: item.patientPackage ?? null,
    benefitSubscription: item.benefitSubscription ?? null,
  }
}

function somarTotaisEntradas(entradas: FinancialEntry[]): FinancialEntryListCounts {
  return entradas.reduce(
    (acc, item) => ({
      amount: acc.amount + item.amount,
      receivedAmount: acc.receivedAmount + item.receivedAmount,
    }),
    { ...COUNTS_VAZIOS },
  )
}

function mapCountsEntradas(
  counts: Partial<FinancialEntryListCounts> | undefined,
  entradas: FinancialEntry[],
): FinancialEntryListCounts {
  if (counts?.amount == null && counts?.receivedAmount == null) {
    return somarTotaisEntradas(entradas)
  }
  return {
    amount: mapMoney(counts.amount),
    receivedAmount: mapMoney(counts.receivedAmount),
  }
}

export async function listarEntradasFinanceiras(
  params?: ListarFinancialEntriesParams,
): Promise<ListEnvelope<FinancialEntry, FinancialEntryListCounts>> {
  const query = params
    ? {
        ...(params.type != null ? { type: params.type } : {}),
        ...(params.status != null ? { status: params.status } : {}),
        ...(params.from ? { from: isoDatePrefix(params.from) } : {}),
        ...(params.to ? { to: isoDatePrefix(params.to) } : {}),
        ...(params.page != null ? { page: params.page } : {}),
        ...(params.limit != null ? { limit: params.limit } : {}),
      }
    : undefined

  const response = await apiClient.get<ListEnvelope<BackendFinancialEntry, FinancialEntryListCounts>>(
    '/financial-entries',
    {
      params: query && Object.keys(query).length > 0 ? query : undefined,
    },
  )
  const data = (response.data.data ?? []).map(mapBackendFinancialEntry)
  return {
    data,
    meta: response.data.meta ?? META_VAZIA,
    counts: mapCountsEntradas(response.data.counts, data),
  }
}

export async function buscarEntradaFinanceira(id: number): Promise<FinancialEntry> {
  const response = await apiClient.get<BackendFinancialEntry>(`/financial-entries/${id}`)
  return mapBackendFinancialEntry(response.data)
}

export async function receberParcelaCartao(
  id: number,
  payload: PatientPaymentRequest,
): Promise<FinancialEntry> {
  const response = await apiClient.post<BackendFinancialEntry>(
    `/financial-entries/${id}/receive`,
    payload,
  )
  return mapBackendFinancialEntry(response.data)
}

export async function criarEntradaParticular(
  payload: CreatePrivateFinancialEntryRequest,
): Promise<FinancialEntry> {
  const response = await apiClient.post<BackendFinancialEntry>('/financial-entries', payload)
  return mapBackendFinancialEntry(response.data)
}

export async function receberCompraPacote(payload: CreatePatientPackageRequest) {
  const { data } = await apiClient.post<BackendFinancialEntry>('/financial-entries/package', payload)
  return mapBackendFinancialEntry(data)
}

export async function receberAdesaoCartao(payload: CreateBenefitSubscriptionRequest & { payment: PatientPaymentRequest }) {
  const { data } = await apiClient.post<BackendFinancialEntry>('/financial-entries/subscription', payload)
  return mapBackendFinancialEntry(data)
}
