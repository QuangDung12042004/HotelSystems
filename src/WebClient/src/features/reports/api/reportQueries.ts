import { useQuery } from '@tanstack/react-query';
import { axiosClient } from '../../../api/axiosClient';
import { RevenueReportData } from '../types/report.types';

export const REVENUE_REPORT_KEY = ['revenue-report'] as const;

export const useRevenueReportQuery = (from: string, to: string) => {
  return useQuery({
    queryKey: [...REVENUE_REPORT_KEY, from, to],
    queryFn: async (): Promise<RevenueReportData> => {
      const response = await axiosClient.get<RevenueReportData>('/reports/revenue', {
        params: { from, to },
      });
      return response.data;
    },
  });
};
