export type UserRole = 'admin' | 'operator';

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  whatsapp: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LocationContainerKind = 'location' | 'container';

export interface LocationOrContainer {
  id: number;
  kind: LocationContainerKind;
  code: string;
  name: string;
  addressOrDetail: string;
  capacityLiters: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EnvironmentalArea {
  id: number;
  name: string;
  coordinatorName: string;
  notes: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BatchStatus = 'Fermentasi' | 'Siap Panen' | 'Sudah Dipanen';

export interface BatchRecord {
  id: number;
  batchCode: string;
  barcode?: string;
  locationId: number;
  containerId: number;
  operatorId: number | null;
  organicWasteKg: number;
  molassesKg: number;
  waterLiters: number;
  startDate: string; // YYYY-MM-DD
  estimatedHarvestDate: string; // YYYY-MM-DD
  actualHarvestDate: string | null;
  harvestVolumeLiters: number | null;
  status: BatchStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type DepositStatus = 'Menunggu' | 'Terverifikasi' | 'Ditolak';

export interface WasteDeposit {
  id: number;
  ticketCode: string;
  citizenName: string;
  whatsapp: string;
  locationId: number;
  weightKg: number;
  wasteType: string;
  status: DepositStatus;
  verifiedBy: number | null;
  verificationNote: string;
  createdAt: string;
  updatedAt: string;
}

export type RequestStatus = 'Menunggu' | 'Disetujui' | 'Selesai' | 'Ditolak';

export interface CitizenRequest {
  id: number;
  ticketCode: string;
  citizenName: string;
  whatsapp: string;
  areaName: string;
  requestedLiters: number;
  purpose: string;
  status: RequestStatus;
  processedBy: number | null;
  operatorNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnvironmentalDistribution {
  id: number;
  areaId: number | null;
  areaName: string;
  volumeLiters: number;
  purpose: string;
  responsiblePerson: string;
  recordedBy: number | null;
  distributedAt: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export type InventoryTxType =
  | 'MASUK_PANEN'
  | 'KELUAR_WARGA'
  | 'PEMBALIKAN_WARGA'
  | 'KELUAR_LINGKUNGAN'
  | 'PENYESUAIAN';

export interface InventoryTransaction {
  id: number;
  transactionType: InventoryTxType;
  deltaLiters: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceType: 'batch' | 'citizen_request' | 'distribution' | 'manual';
  referenceId: number;
  notes: string;
  createdBy: number | null;
  createdAt: string;
}

export interface EducationGuide {
  id: number;
  slug: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  imageUrl?: string;
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomToolGuide {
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

export interface AuditLog {
  id: number;
  actorId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface DatabaseState {
  meta: {
    nextIds: {
      users: number;
      locationsOrContainers: number;
      environmentalAreas: number;
      batches: number;
      wasteDeposits: number;
      citizenRequests: number;
      environmentalDistributions: number;
      inventoryTransactions: number;
      educationGuides: number;
      customTools?: number;
      auditLogs: number;
    };
  };
  users: UserRecord[];
  locationsOrContainers: LocationOrContainer[];
  environmentalAreas: EnvironmentalArea[];
  batches: BatchRecord[];
  wasteDeposits: WasteDeposit[];
  citizenRequests: CitizenRequest[];
  environmentalDistributions: EnvironmentalDistribution[];
  inventoryTransactions: InventoryTransaction[];
  educationGuides: EducationGuide[];
  customTools?: CustomToolGuide[];
  auditLogs: AuditLog[];
}
