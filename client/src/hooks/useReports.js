import { useQuery } from '@tanstack/react-query';

import { reportsService } from '@/services/reports.service';

export const useAttendanceReport = (branchId, params) =>
  useQuery({
    queryKey: ['reports', 'attendance', branchId, params],
    queryFn: () => reportsService.attendance(branchId, params),
    placeholderData: (previous) => previous,
  });

export const useAttendanceStudents = (branchId, params) =>
  useQuery({
    queryKey: ['reports', 'attendance-students', branchId, params],
    queryFn: () => reportsService.attendanceStudents(branchId, params),
    enabled: Boolean(params),
  });
