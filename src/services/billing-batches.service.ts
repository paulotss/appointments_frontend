import type { PagedList } from '../types/listEnvelope'
import {
  mapMoney,
  type BillingBatch,
  type BillingBatchGuide,
  type CreateBillingBatchRequest,
  type ListarBillingBatchesParams,
  type ReceiveBillingBatchRequest,
  type UpdateBillingBatchRequest,
} from '../types/financeiro'
import type { TissGuideType } from '../types/tiss'
import { isoDatePrefix } from '../utils/dataISO'
import { apiClient } from './apiClient'

const META_VAZIA = { page: 1, limit: 50, total: 0, totalPages: 1 }

interface BackendRef {
  id: number
  name: string
}

interface BackendGuideProcedure {
  value: string | number
  usedQuantity: number
  procedure?: BackendRef
}

interface BackendGuide {
  id: number
  guideNumber?: string | null
  operatorGuideNumber?: string | null
  patient?: BackendRef
  healthProfessional?: BackendRef
  expirationDate?: string
  tissGuideType?: TissGuideType | null
  procedures?: BackendGuideProcedure[]
}

interface BackendBatchGuide {
  id: number
  billingBatchId: number
  insuranceGuideId: number
  billedAmount: string | number
  receivedAmount: string | number | null
  glosaReason: string | null
  insuranceGuide?: BackendGuide
}

interface BackendFinancialEntryRef {
  id: number
  status: NonNullable<BillingBatch['financialEntry']>['status']
  amount: string | number
  receivedAmount: string | number
}

interface BackendBillingBatch {
  id: number
  healthPlanId: number
  batchNumber: string
  status: BillingBatch['status']
  billedAmount: string | number
  receivedAmount: string | number
  billedAt: string | null
  settledAt: string | null
  protocolNumber: string | null
  createdAt: string
  healthPlan?: BackendRef
  guides?: BackendBatchGuide[]
  financialEntry?: BackendFinancialEntryRef | null
}

function mapGuide(item: BackendBatchGuide): BillingBatchGuide {
  return {
    id: item.id,
    billingBatchId: item.billingBatchId,
    insuranceGuideId: item.insuranceGuideId,
    billedAmount: mapMoney(item.billedAmount),
    receivedAmount: item.receivedAmount == null ? null : mapMoney(item.receivedAmount),
    glosaReason: item.glosaReason ?? null,
    insuranceGuide: item.insuranceGuide
      ? {
          id: item.insuranceGuide.id,
          guideNumber: item.insuranceGuide.guideNumber ?? null,
          operatorGuideNumber: item.insuranceGuide.operatorGuideNumber ?? null,
          patient: item.insuranceGuide.patient,
          healthProfessional: item.insuranceGuide.healthProfessional,
          expirationDate: item.insuranceGuide.expirationDate
            ? isoDatePrefix(item.insuranceGuide.expirationDate)
            : undefined,
          tissGuideType: item.insuranceGuide.tissGuideType ?? null,
          procedures: item.insuranceGuide.procedures,
        }
      : undefined,
  }
}

export function mapBackendBillingBatch(item: BackendBillingBatch): BillingBatch {
  return {
    id: item.id,
    healthPlanId: item.healthPlanId,
    batchNumber: item.batchNumber || String(item.id),
    status: item.status,
    billedAmount: mapMoney(item.billedAmount),
    receivedAmount: mapMoney(item.receivedAmount),
    billedAt: item.billedAt,
    settledAt: item.settledAt,
    protocolNumber: item.protocolNumber ?? null,
    createdAt: item.createdAt,
    healthPlan: item.healthPlan,
    guides: (item.guides ?? []).map(mapGuide),
    financialEntry: item.financialEntry
      ? {
          id: item.financialEntry.id,
          status: item.financialEntry.status,
          amount: mapMoney(item.financialEntry.amount),
          receivedAmount: mapMoney(item.financialEntry.receivedAmount),
        }
      : null,
  }
}

export async function listarLotesTiss(
  params?: ListarBillingBatchesParams,
): Promise<PagedList<BillingBatch>> {
  const query = params
    ? {
        ...(params.healthPlanId != null ? { healthPlanId: params.healthPlanId } : {}),
        ...(params.status != null ? { status: params.status } : {}),
        ...(params.page != null ? { page: params.page } : {}),
        ...(params.limit != null ? { limit: params.limit } : {}),
      }
    : undefined

  const response = await apiClient.get<PagedList<BackendBillingBatch>>('/billing-batches', {
    params: query && Object.keys(query).length > 0 ? query : undefined,
  })
  return {
    data: (response.data.data ?? []).map(mapBackendBillingBatch),
    meta: response.data.meta ?? META_VAZIA,
  }
}

export async function listarTodosLotesTiss(
  params?: Omit<ListarBillingBatchesParams, 'page' | 'limit'>,
): Promise<BillingBatch[]> {
  const limit = 100
  let page = 1
  const todos: BillingBatch[] = []

  while (true) {
    const resultado = await listarLotesTiss({ ...params, page, limit })
    todos.push(...resultado.data)
    if (page >= resultado.meta.totalPages || resultado.data.length === 0) break
    page += 1
  }

  return todos
}

export async function buscarLoteTiss(id: number): Promise<BillingBatch> {
  const response = await apiClient.get<BackendBillingBatch>(`/billing-batches/${id}`)
  return mapBackendBillingBatch(response.data)
}

export async function criarLoteTiss(payload: CreateBillingBatchRequest): Promise<BillingBatch> {
  const response = await apiClient.post<BackendBillingBatch>('/billing-batches', payload)
  return mapBackendBillingBatch(response.data)
}

export async function atualizarLoteTiss(
  id: number,
  payload: UpdateBillingBatchRequest,
): Promise<BillingBatch> {
  const response = await apiClient.patch<BackendBillingBatch>(`/billing-batches/${id}`, payload)
  return mapBackendBillingBatch(response.data)
}

export async function faturarLoteTiss(id: number): Promise<BillingBatch> {
  const response = await apiClient.post<BackendBillingBatch>(`/billing-batches/${id}/bill`)
  return mapBackendBillingBatch(response.data)
}

export async function receberLoteTiss(
  id: number,
  payload: ReceiveBillingBatchRequest,
): Promise<BillingBatch> {
  const response = await apiClient.post<BackendBillingBatch>(`/billing-batches/${id}/receive`, payload)
  return mapBackendBillingBatch(response.data)
}

function filenameFromDisposition(header: string | undefined, fallback: string): string {
  if (!header) return fallback
  const utf = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf?.[1]) return decodeURIComponent(utf[1])
  const simple = header.match(/filename="?([^";]+)"?/i)
  return simple?.[1]?.trim() || fallback
}

export async function exportarXmlTissLote(id: number): Promise<{ blob: Blob; filename: string }> {
  const response = await apiClient.get<Blob>(`/billing-batches/${id}/tiss-xml`, {
    responseType: 'blob',
  })
  const disposition = response.headers['content-disposition'] as string | undefined
  return {
    blob: response.data,
    filename: filenameFromDisposition(disposition, `lote-${id}-tiss.xml`),
  }
}

export async function baixarImagensGuiasLote(id: number): Promise<{ blob: Blob; filename: string }> {
  const response = await apiClient.get<Blob>(`/billing-batches/${id}/guide-documents`, {
    responseType: 'blob',
  })
  const disposition = response.headers['content-disposition'] as string | undefined
  return {
    blob: response.data,
    filename: filenameFromDisposition(disposition, `lote-${id}-guias.zip`),
  }
}
