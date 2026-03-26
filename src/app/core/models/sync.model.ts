export interface SyncMetadata {
  localId?: string;
  serverId?: any;
  pendingSync?: boolean;
  actionType?: 'create' | 'update' | 'delete' | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SyncableEntity extends SyncMetadata {
  [key: string]: any;
}
