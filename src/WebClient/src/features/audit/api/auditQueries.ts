import { useQuery } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';

export interface AuditLogItem {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadataJson?: string | null;
  occurredAtUtc: string;
}

export const AUDIT_LOGS_KEY = ['audit-logs'] as const;

export const useAuditLogsQuery = (action?: string, keyword?: string, limit = 100) => {
  return useQuery({
    queryKey: [...AUDIT_LOGS_KEY, action ?? '', keyword ?? '', limit],
    queryFn: async (): Promise<AuditLogItem[]> => {
      const params: Record<string, string | number> = { limit };
      if (action?.trim()) params.action = action.trim();
      if (keyword?.trim()) params.keyword = keyword.trim();
      const response = await axiosClient.get<AuditLogItem[]>('/audit-logs', { params });
      return response.data;
    },
  });
};
