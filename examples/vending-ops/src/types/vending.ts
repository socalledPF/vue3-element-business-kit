import type { BaseEntity, PageQuery } from './api'

export type CabinetType = '1' | '2' | '3'
export type NormalStatus = '0' | '1'
export type ReviewStatus = '0' | '1' | '2'

export interface Cabinet extends BaseEntity {
  cabinetId: number
  cabinetCode: string
  cabinetName: string
  cabinetType: CabinetType
  areaName: string
  address?: string
  slotCount: number
  contactName?: string
  contactPhone?: string
  validFrom?: string
  validUntil?: string
  status?: NormalStatus
}

export interface CabinetForm {
  cabinetId?: number
  cabinetCode: string
  cabinetName: string
  cabinetType: CabinetType
  areaName: string
  address?: string
  slotCount: number
  contactName?: string
  contactPhone?: string
  validFrom?: string
  validUntil?: string
  status?: NormalStatus
  remark?: string
}

export interface CabinetQuery extends PageQuery {
  cabinetCode?: string
  cabinetName?: string
  cabinetType?: string
  areaName?: string
  status?: string
  params?: {
    beginValidUntil?: string
    endValidUntil?: string
    [key: string]: unknown
  }
}

export interface Photo extends BaseEntity {
  photoId: number
  cabinetId: number
  cabinetCode: string
  shelfImage: string
  shotTime: string
  productCount: number
  fillRate: number
  confidence: number
  reviewStatus: ReviewStatus
  rejectReason?: string
  reviewer?: string
  reviewTime?: string
}

export interface PhotoReviewPayload {
  photoIds: number[]
  reviewStatus: '1' | '2'
  rejectReason?: string
}

export interface PhotoQuery extends PageQuery {
  cabinetCode?: string
  reviewStatus?: string
  params?: {
    beginShotTime?: string
    endShotTime?: string
    beginFillRate?: number | string
    endFillRate?: number | string
    beginConfidence?: number | string
    endConfidence?: number | string
    [key: string]: unknown
  }
}

export interface Recognition extends BaseEntity {
  recognitionId: number
  cabinetType: CabinetType
  minConfidence: number
  overlapThreshold: number
  minBoxSize: number
  maxBoxCount: number
  brightnessMin: number
  brightnessMax: number
  blurThreshold: number
  tiltMax: number
  fillWarnRate: number
  fillAlertRate: number
  misplaceTolerance: number
  reviewBelow: number
  captureInterval: number
  retryTimes: number
  timeoutSeconds: number
}

export interface RecognitionForm {
  recognitionId: number
  cabinetType?: CabinetType
  minConfidence: number
  overlapThreshold: number
  minBoxSize: number
  maxBoxCount: number
  brightnessMin: number
  brightnessMax: number
  blurThreshold: number
  tiltMax: number
  fillWarnRate: number
  fillAlertRate: number
  misplaceTolerance: number
  reviewBelow: number
  captureInterval: number
  retryTimes: number
  timeoutSeconds: number
  remark?: string
}

export interface RecognitionQuery extends PageQuery {
  cabinetType?: string
}

export interface Inspector extends BaseEntity {
  inspectorId: number
  inspectorCode: string
  inspectorName: string
  phone: string
  areaName: string
  photoImage?: string
  hireDate?: string
  status?: NormalStatus
}

export interface InspectorForm {
  inspectorId?: number
  inspectorCode: string
  inspectorName: string
  phone: string
  areaName: string
  photoImage?: string
  hireDate?: string
  status?: NormalStatus
  remark?: string
}

export interface InspectorQuery extends PageQuery {
  inspectorCode?: string
  inspectorName?: string
  phone?: string
  areaName?: string
  status?: string
  params?: Record<string, unknown>
}
