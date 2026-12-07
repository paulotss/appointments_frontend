import type { CouncilType } from './profissional'
import type { TissGuideType, TissParticipationDegree } from './tiss'

export const INSURANCE_GUIDE_STATUSES = ['pending', 'under_analysis', 'authorized'] as const

export type InsuranceGuideStatus = (typeof INSURANCE_GUIDE_STATUSES)[number]

export const INSURANCE_GUIDE_STATUS_LABELS: Record<InsuranceGuideStatus, string> = {
  pending: 'Pendente',
  under_analysis: 'Em análise',
  authorized: 'Autorizada',
}

export interface InsuranceGuideRef {
  id: number
  name: string
}

export interface InsuranceGuidePlanRef extends InsuranceGuideRef {
  submissionDeadlineDays: number
}

export interface InsuranceGuideProcedureRef {
  id: number
  name: string
  value: string | number
  specialtyId: number
  tissGuideType?: TissGuideType
  specialty?: InsuranceGuideRef
  healthPlanPrices?: Array<{
    healthPlanId: number
    tissCode: string
    value: string | number
  }>
}

export interface InsuranceGuideProcedure {
  id: number
  insuranceGuideId: number
  procedureId: number
  authorizedQuantity: number
  usedQuantity: number
  value: string | number
  procedure?: InsuranceGuideProcedureRef
}

export interface InsuranceGuideProcedureInput {
  procedureId: number
  authorizedQuantity: number
  sessionDates?: string[]
  value?: number
}

export interface InsuranceGuideDocument {
  id: number
  insuranceGuideId: number
  originalName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
}

export interface InsuranceGuide {
  id: number
  healthPlanId: number
  patientId: number
  healthProfessionalId: number
  guideNumber: string | null
  operatorGuideNumber: string | null
  authorizationPassword: string | null
  authorizationDate: string
  expirationDate: string
  isBilled: boolean
  billingBatchId: number | null
  status: InsuranceGuideStatus
  tissGuideType: TissGuideType | null
  participationDegree: TissParticipationDegree
  executorCbosCode: string | null
  requesterName: string | null
  requesterCouncilType: CouncilType | null
  requesterCouncilNumber: string | null
  requesterCouncilUf: string | null
  requesterCbosCode: string | null
  healthPlan?: InsuranceGuidePlanRef
  patient?: InsuranceGuideRef
  healthProfessional?: InsuranceGuideRef
  procedures: InsuranceGuideProcedure[]
  documents: InsuranceGuideDocument[]
}

export interface CreateInsuranceGuideRequest {
  healthPlanId: number
  patientId: number
  healthProfessionalId: number
  guideNumber?: string
  operatorGuideNumber?: string | null
  authorizationPassword?: string | null
  authorizationDate?: string
  expirationDate?: string
  isBilled?: boolean
  status?: InsuranceGuideStatus
  participationDegree?: TissParticipationDegree
  executorCbosCode: string
  requester?: {
    name: string
    councilType: CouncilType
    councilNumber: string
    councilUf: string
    cbosCode: string
  }
  saveRequesterForNextAuthorizations?: boolean
  procedures: InsuranceGuideProcedureInput[]
}

export interface UpdateInsuranceGuideRequest {
  healthPlanId?: number
  patientId?: number
  healthProfessionalId?: number
  guideNumber?: string | null
  operatorGuideNumber?: string | null
  authorizationPassword?: string | null
  authorizationDate?: string
  expirationDate?: string
  isBilled?: boolean
  status?: InsuranceGuideStatus
  participationDegree?: TissParticipationDegree
  executorCbosCode?: string
  requester?: {
    name: string
    councilType: CouncilType
    councilNumber: string
    councilUf: string
    cbosCode: string
  }
  saveRequesterForNextAuthorizations?: boolean
  procedures?: InsuranceGuideProcedureInput[]
}

export interface ListarGuiasParams {
  isBilled?: boolean
  status?: InsuranceGuideStatus
  patientId?: number
  healthProfessionalId?: number
  healthPlanId?: number
  availableForBilling?: boolean
  withoutAppointment?: boolean
  page?: number
  limit?: number
}

export function saldoGuiaProcedimento(item: Pick<InsuranceGuideProcedure, 'authorizedQuantity' | 'usedQuantity'>): number {
  return Math.max(0, item.authorizedQuantity - item.usedQuantity)
}

export function guiaProcedimentosTotalmenteUtilizados(
  procedimentos: Pick<InsuranceGuideProcedure, 'authorizedQuantity' | 'usedQuantity'>[],
): boolean {
  return (
    procedimentos.length > 0 &&
    procedimentos.every((item) => item.usedQuantity === item.authorizedQuantity)
  )
}

export function rotuloGuia(guia: Pick<InsuranceGuide, 'id' | 'guideNumber' | 'healthPlan' | 'status'>): string {
  const plano = guia.healthPlan?.name ?? 'Plano'
  const identificador = guia.guideNumber?.trim() || `#${guia.id}`
  return `${identificador} · ${plano} · ${INSURANCE_GUIDE_STATUS_LABELS[guia.status] ?? guia.status}`
}

export function guiaElegivelParaFaturar(
  guia: Pick<InsuranceGuide, 'isBilled' | 'billingBatchId' | 'procedures'>,
): boolean {
  return (
    !guia.isBilled &&
    guia.billingBatchId == null &&
    guia.procedures.some((item) => item.usedQuantity > 0)
  )
}

export const GUIDE_DOCUMENT_MAX_FILES = 3
export const GUIDE_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024
export const GUIDE_DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const

