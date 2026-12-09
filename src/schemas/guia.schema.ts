import { z } from 'zod'
import { INSURANCE_GUIDE_STATUSES } from '../types/guia'
import { isCouncilType } from '../types/profissional'
import { TISS_PARTICIPATION_DEGREE_CODES } from '../types/tiss'
import { hojeLocalISO } from '../utils/dataISO'
import { UFS_BRASIL } from '../utils/ufBrasil'

const procedimentoGuiaSchema = z.object({
  procedureId: z.number({ error: 'Selecione o procedimento' }).int().positive('Selecione o procedimento'),
  authorizedQuantity: z.coerce
    .number({ error: 'Informe a quantidade autorizada' })
    .int('Informe um número inteiro')
    .min(1, 'Quantidade autorizada deve ser no mínimo 1'),
  value: z.number({ error: 'Informe o valor' }).min(0, 'Informe o valor'),
  sessionDates: z.array(z.string()).optional(),
})

export const guiaSchema = z.object({
  healthPlanId: z.number({ error: 'Selecione o plano de saúde' }).int().positive('Selecione o plano de saúde'),
  patientId: z.number({ error: 'Selecione o paciente' }).int().positive('Selecione o paciente'),
  healthProfessionalId: z
    .number({ error: 'Selecione o profissional' })
    .int()
    .positive('Selecione o profissional'),
  status: z.enum(INSURANCE_GUIDE_STATUSES),
  guideNumber: z
    .string()
    .trim()
    .min(1, 'Informe o número da guia do prestador'),
  operatorGuideNumber: z.string().trim().max(20, 'Use até 20 caracteres para o número da operadora').optional(),
  authorizationPassword: z.string().trim().max(20, 'A senha deve ter no máximo 20 caracteres').optional(),
  participationDegree: z.enum(TISS_PARTICIPATION_DEGREE_CODES),
  authorizationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de autorização'),
  expirationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de validade'),
  registrarSessoes: z.boolean().optional(),
  executorCbosCode: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .refine((value) => /^\d{6}$/.test(value), { message: 'Selecione o CBOS do executante' }),
  tissGuideType: z.enum(['consulta', 'sp_sadt']).nullable().optional(),
  requesterName: z.string().optional(),
  requesterCouncilType: z.string().optional(),
  requesterCouncilNumber: z.string().optional(),
  requesterCouncilUf: z.string().optional(),
  requesterCbosCode: z.string().optional(),
  saveRequesterForNextAuthorizations: z.boolean().optional(),
  procedures: z
    .array(procedimentoGuiaSchema)
    .min(1, 'Informe ao menos um procedimento')
    .superRefine((items, ctx) => {
      const ids = items.map((item) => item.procedureId)
      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: 'custom',
          message: 'Procedimentos duplicados não são permitidos',
          path: [],
        })
      }
    }),
}).superRefine((values, ctx) => {
  if (!values.registrarSessoes) return
  if (values.status !== 'authorized') {
    ctx.addIssue({
      code: 'custom',
      message: 'A guia precisa estar autorizada para registrar sessões finalizadas',
      path: ['status'],
    })
  }
  const hoje = hojeLocalISO()
  values.procedures.forEach((item, index) => {
    const dates = item.sessionDates ?? []
    if (dates.length < 1) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe ao menos uma sessão',
        path: ['procedures', index, 'sessionDates'],
      })
      return
    }
    if (dates.length > item.authorizedQuantity) {
      ctx.addIssue({
        code: 'custom',
        message: 'A quantidade de sessões não pode passar da autorizada',
        path: ['procedures', index, 'sessionDates'],
      })
    }
    if (dates.some((date) => !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < values.authorizationDate || date > hoje)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Cada sessão deve estar entre a autorização e hoje',
        path: ['procedures', index, 'sessionDates'],
      })
    }
  })
}).superRefine((values, ctx) => {
  if (values.tissGuideType !== 'sp_sadt') return
  if ((values.requesterName ?? '').trim().length < 3) {
    ctx.addIssue({ code: 'custom', message: 'Informe o nome do solicitante', path: ['requesterName'] })
  }
  if (!isCouncilType(values.requesterCouncilType ?? '')) {
    ctx.addIssue({ code: 'custom', message: 'Selecione o conselho', path: ['requesterCouncilType'] })
  }
  if ((values.requesterCouncilNumber ?? '').trim().length < 1) {
    ctx.addIssue({ code: 'custom', message: 'Informe o número do conselho', path: ['requesterCouncilNumber'] })
  }
  if (!(UFS_BRASIL as readonly string[]).includes((values.requesterCouncilUf ?? '').trim().toUpperCase())) {
    ctx.addIssue({ code: 'custom', message: 'Selecione a UF', path: ['requesterCouncilUf'] })
  }
  if (!/^\d{6}$/.test((values.requesterCbosCode ?? '').replace(/\D/g, ''))) {
    ctx.addIssue({ code: 'custom', message: 'Selecione o CBO-S', path: ['requesterCbosCode'] })
  }
})

export type GuiaFormInput = z.input<typeof guiaSchema>
export type GuiaFormValues = z.infer<typeof guiaSchema>
