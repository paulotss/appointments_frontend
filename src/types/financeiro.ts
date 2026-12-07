import { parseValorDecimal } from '../utils/moedaBRL'
import type { TissGuideType } from './tiss'

export const PAYMENT_METHODS = ['pix', 'debit', 'credit', 'cash', 'transfer'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  debit: 'Débito',
  credit: 'Crédito',
  cash: 'Dinheiro',
  transfer: 'Transferência',
}

export const FINANCIAL_ENTRY_TYPES = [
  'private_procedure',
  'health_plan',
  'procedure_package',
  'benefit_subscription',
] as const
export type FinancialEntryType = (typeof FINANCIAL_ENTRY_TYPES)[number]

export const FINANCIAL_ENTRY_TYPE_LABELS: Record<FinancialEntryType, string> = {
  private_procedure: 'Particular',
  health_plan: 'Plano de saúde',
  procedure_package: 'Pacote',
  benefit_subscription: 'Cartão',
}

export const FINANCIAL_ENTRY_STATUSES = ['pending', 'paid', 'partially_paid', 'cancelled'] as const
export type FinancialEntryStatus = (typeof FINANCIAL_ENTRY_STATUSES)[number]

export const FINANCIAL_ENTRY_STATUS_LABELS: Record<FinancialEntryStatus, string> = {
  pending: 'Pendente',
  paid: 'Pago',
  partially_paid: 'Parcialmente pago',
  cancelled: 'Cancelado',
}

export const PAYABLE_KINDS = ['material', 'service'] as const
export type PayableKind = (typeof PAYABLE_KINDS)[number]

export const PAYABLE_KIND_LABELS: Record<PayableKind, string> = {
  material: 'Material',
  service: 'Serviço',
}

export const PAYABLE_STATUSES = ['pending', 'paid', 'cancelled'] as const
export type PayableStatus = (typeof PAYABLE_STATUSES)[number]

export const PAYABLE_STATUS_LABELS: Record<PayableStatus, string> = {
  pending: 'Pendente',
  paid: 'Pago',
  cancelled: 'Cancelado',
}

export const BILLING_BATCH_STATUSES = ['open', 'billed', 'settled', 'cancelled'] as const
export type BillingBatchStatus = (typeof BILLING_BATCH_STATUSES)[number]

export const BILLING_BATCH_STATUS_LABELS: Record<BillingBatchStatus, string> = {
  open: 'Aberto',
  billed: 'Faturado',
  settled: 'Quitado',
  cancelled: 'Cancelado',
}

export interface FinanceiroRef {
  id: number
  name: string
}

export interface FinanceiroSupplierRef {
  id: number
  legalName: string
  tradeName: string
}

export interface FinancialEntryItem {
  id: number
  financialEntryId: number
  procedureId: number
  quantity: number
  unitValue: number
  description: string
  procedure?: FinanceiroRef
}

export interface FinancialEntryAppointmentRef {
  id: number
  patientId: number
  healthProfessionalId: number
  patient?: FinanceiroRef
  healthProfessional?: FinanceiroRef
}

export interface FinancialEntryBatchRef {
  id: number
  healthPlanId: number
  batchNumber?: string
  healthPlan?: FinanceiroRef
}

export interface FinancialEntry {
  id: number
  type: FinancialEntryType
  status: FinancialEntryStatus
  grossAmount: number
  discountAmount: number
  surchargeAmount: number
  amount: number
  receivedAmount: number
  paymentMethod: PaymentMethod | null
  paymentReference?: string | null
  receivingAccount?: string | null
  creditInstallmentCount?: number | null
  paidAt: string | null
  notes: string | null
  clinicalAppointmentId: number | null
  billingBatchId: number | null
  patientPackageId: number | null
  benefitSubscriptionId: number | null
  dueDate: string | null
  installmentNumber: number | null
  createdAt: string
  items: FinancialEntryItem[]
  clinicalAppointment?: FinancialEntryAppointmentRef | null
  billingBatch?: FinancialEntryBatchRef | null
  patientPackage?: { id: number; patient?: FinanceiroRef; package?: FinanceiroRef } | null
  benefitSubscription?: {
    id: number
    cardNumber: string
    patient?: FinanceiroRef
    plan?: FinanceiroRef
  } | null
}

export interface PatientPaymentRequest {
  paymentReference?: string
  receivingAccount?: string
  expectedAmount?: number
  receiptRequestId?: string
  creditInstallmentCount?: number
  paymentMethod: PaymentMethod
  paidAt?: string
  discountAmount?: number
  surchargeAmount?: number
  notes?: string
}

export interface CreatePrivateFinancialEntryRequest extends PatientPaymentRequest {
  clinicalAppointmentId: number
}

export interface ListarFinancialEntriesParams {
  type?: FinancialEntryType
  status?: FinancialEntryStatus
  from?: string
  to?: string
  page?: number
  limit?: number
}

export type FiltroStatusEntrada = 'all' | Extract<FinancialEntryStatus, 'pending' | 'paid'>

export type FiltroTipoEntrada = 'all' | FinancialEntryType

export type FinancialEntryListCounts = {
  amount: number
  receivedAmount: number
}

export interface FinancialExitPayableRef {
  id: number
  description: string
  supplierId: number
  supplier?: FinanceiroSupplierRef
}

export interface FinancialExit {
  id: number
  payableId: number
  amount: number
  paymentMethod: PaymentMethod
  paidAt: string
  createdAt: string
  payable?: FinancialExitPayableRef
}

export interface ListarFinancialExitsParams {
  supplierId?: number
  from?: string
  to?: string
  paymentMethod?: PaymentMethod
  page?: number
  limit?: number
}

export type FinancialExitListCounts = {
  amount: number
}

export const PAYABLE_DOCUMENT_MAX_FILES = 3
export const PAYABLE_DOCUMENT_MAX_BYTES = 1024 * 1024
export const PAYABLE_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const

export interface PayableDocument {
  id: number
  payableId: number
  originalName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
}

export interface Payable {
  id: number
  supplierId: number
  kind: PayableKind
  description: string
  amount: number
  dueDate: string
  competenceDate?: string | null
  invoiceNumber: string | null
  notes: string | null
  status: PayableStatus
  paidAt: string | null
  createdAt: string
  supplier?: FinanceiroSupplierRef
  financialExit?: FinancialExit | null
  documents: PayableDocument[]
}

export interface CreatePayableRequest {
  supplierId: number
  kind: PayableKind
  description: string
  amount: number
  dueDate: string
  competenceDate?: string | null
  invoiceNumber?: string
  notes?: string
}

export type UpdatePayableRequest = Partial<CreatePayableRequest>

export interface PayPayableRequest {
  paymentMethod: PaymentMethod
  paidAt?: string
}

export const PAYABLE_SORT_FIELDS = [
  'description',
  'supplier',
  'kind',
  'amount',
  'dueDate',
  'status',
] as const
export type PayableSortField = (typeof PAYABLE_SORT_FIELDS)[number]
export type PayableSortOrder = 'asc' | 'desc'

export interface ListarPayablesParams {
  status?: PayableStatus
  supplierId?: number
  from?: string
  to?: string
  sortBy?: PayableSortField
  sortOrder?: PayableSortOrder
  page?: number
  limit?: number
}

export interface BillingBatchGuide {
  id: number
  billingBatchId: number
  insuranceGuideId: number
  billedAmount: number
  receivedAmount: number | null
  glosaReason: string | null
  insuranceGuide?: {
    id: number
    guideNumber?: string | null
    operatorGuideNumber?: string | null
    patient?: FinanceiroRef
    healthProfessional?: FinanceiroRef
    expirationDate?: string
    tissGuideType?: TissGuideType | null
    procedures?: Array<{
      value: string | number
      usedQuantity: number
      procedure?: FinanceiroRef
    }>
  }
}

export interface BillingBatch {
  id: number
  healthPlanId: number
  batchNumber: string
  status: BillingBatchStatus
  billedAmount: number
  receivedAmount: number
  billedAt: string | null
  settledAt: string | null
  protocolNumber: string | null
  createdAt: string
  healthPlan?: FinanceiroRef
  guides: BillingBatchGuide[]
  financialEntry?: Pick<FinancialEntry, 'id' | 'status' | 'amount' | 'receivedAmount'> | null
}

export interface ReceiveBillingBatchItemRequest {
  insuranceGuideId: number
  receivedAmount: number
  glosaReason?: string
}

export interface ReceiveBillingBatchRequest {
  receivedAmount: number
  paymentMethod?: PaymentMethod
  paidAt?: string
  items?: ReceiveBillingBatchItemRequest[]
}

export interface CreateBillingBatchRequest {
  healthPlanId: number
  insuranceGuideIds: number[]
  protocolNumber?: string
}

export interface UpdateBillingBatchRequest {
  addInsuranceGuideIds?: number[]
  removeInsuranceGuideIds?: number[]
  protocolNumber?: string
}

export interface ListarBillingBatchesParams {
  healthPlanId?: number
  status?: BillingBatchStatus
  page?: number
  limit?: number
}

export function mapMoney(value: string | number | null | undefined): number {
  const n = parseValorDecimal(value)
  return Number.isNaN(n) ? 0 : n
}

export function origemEntrada(item: FinancialEntry): string {
  if (item.type === 'private_procedure') {
    return item.clinicalAppointment?.patient?.name ?? 'Particular'
  }
  if (item.type === 'procedure_package') {
    const pacote = item.patientPackage?.package?.name
    const paciente = item.patientPackage?.patient?.name
    if (pacote && paciente) return `${paciente} · ${pacote}`
    return paciente ?? pacote ?? 'Pacote'
  }
  if (item.type === 'benefit_subscription') {
    const paciente = item.benefitSubscription?.patient?.name
    const plano = item.benefitSubscription?.plan?.name
    const cartao = item.benefitSubscription?.cardNumber
    if (paciente && plano) return `${paciente} · ${plano}`
    return paciente ?? cartao ?? 'Cartão'
  }
  return item.billingBatch?.healthPlan?.name ?? 'Plano de saúde'
}

export function valorFaturavelGuia(
  procedures: Array<{ value: string | number; usedQuantity: number }>,
): number {
  return procedures.reduce((total, item) => {
    return total + mapMoney(item.value) * item.usedQuantity
  }, 0)
}
