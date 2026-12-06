export type UserRole = 'admin' | 'operator';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface PublicSummary {
  totalProcessedWasteKg: number;
  totalProducedLiters: number;
  availableStockLiters: number;
  stockStatus: 'Tersedia' | 'Menipis' | 'Kosong';
  activeFermentingCount: number;
  readyToHarvestCount: number;
  harvestedCount: number;
  totalVerifiedDepositsKg: number;
  totalDistributedEnvLiters: number;
  totalCitizenFulfilledLiters: number;
  batchChart: Array<{
    batchCode: string;
    organicWasteKg: number;
    estimatedYieldLiters: number;
    actualHarvestLiters: number;
    status: string;
  }>;
}

export interface BatchItem {
  id: number;
  batchCode: string;
  barcode: string;
  locationId: number;
  containerId: number;
  locationName: string;
  containerName: string;
  organicWasteKg: number;
  molassesKg: number;
  waterLiters: number;
  startDate: string;
  estimatedHarvestDate: string;
  actualHarvestDate: string | null;
  harvestVolumeLiters: number | null;
  status: 'Fermentasi' | 'Siap Panen' | 'Sudah Dipanen';
  notes: string;
  daysRemaining: number;
  daysElapsed?: number;
  progressPercent?: number;
}

export interface LocationOrContainerItem {
  id: number;
  kind: 'location' | 'container';
  code: string;
  name: string;
  addressOrDetail: string;
  capacityLiters: number | null;
  isActive: boolean;
}

export interface EnvironmentalAreaItem {
  id: number;
  name: string;
  coordinatorName: string;
  notes: string;
  isActive: boolean;
}

export interface EducationGuideItem {
  id: number;
  slug: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  imageUrl?: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface CustomToolItem {
  id: number;
  name: string;
  category: string;
  capacityOrSpec: string;
  description: string;
  imageDataUrl: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CitizenRequestItem {
  id: number;
  ticketCode: string;
  citizenName: string;
  whatsapp: string;
  areaName: string;
  requestedLiters: number;
  purpose: string;
  status: 'Menunggu' | 'Disetujui' | 'Selesai' | 'Ditolak';
  operatorNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface WasteDepositItem {
  id: number;
  ticketCode: string;
  citizenName: string;
  whatsapp: string;
  locationId: number;
  locationName?: string;
  weightKg: number;
  wasteType: string;
  status: 'Menunggu' | 'Terverifikasi' | 'Ditolak';
  verificationNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface DistributionItem {
  id: number;
  areaId: number | null;
  areaName: string;
  volumeLiters: number;
  purpose: string;
  responsiblePerson: string;
  distributedAt: string;
  createdAt: string;
}

export interface InventoryTransactionItem {
  id: number;
  transactionType:
    | 'MASUK_PANEN'
    | 'KELUAR_WARGA'
    | 'PEMBALIKAN_WARGA'
    | 'KELUAR_LINGKUNGAN'
    | 'PENYESUAIAN';
  deltaLiters: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceType: string;
  referenceId: number;
  notes: string;
  createdByName?: string;
  createdAt: string;
}

export interface UserAccountItem {
  id: number;
  fullName: string;
  email: string;
  whatsapp: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: number;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}
