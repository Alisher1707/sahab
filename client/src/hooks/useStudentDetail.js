import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { studentDetailService as service } from '@/services/studentDetail.service';

export const detailKeys = {
  student: (id) => ['student', id],
  payments: (id, kind) => ['student-payments', id, kind ?? 'all'],
  notes: (id) => ['student-notes', id],
  activities: (id) => ['student-activities', id],
  sms: (id) => ['student-sms', id],
  paymentMethods: ['payment-methods'],
  reasons: (kind) => ['reasons', kind],
  smsTemplates: ['sms-templates'],
  attendance: (id, groupId, month) => ['student-attendance', id, groupId, month ?? 'current'],
  tasks: (id) => ['student-tasks', id],
  assignees: ['task-assignees'],
  calls: (id) => ['student-calls', id],
  ltv: (id) => ['student-ltv', id],
  ungrouped: (id) => ['student-ungrouped', id],
};

export const useStudent = (id) =>
  useQuery({ queryKey: detailKeys.student(id), queryFn: () => service.get(id), enabled: !!id });

export const useStudentPayments = (id, kind) =>
  useQuery({
    queryKey: detailKeys.payments(id, kind),
    queryFn: () => service.payments(id, kind),
    enabled: !!id,
  });

export const useStudentNotes = (id) =>
  useQuery({ queryKey: detailKeys.notes(id), queryFn: () => service.notes(id), enabled: !!id });

export const useStudentActivities = (id, page) =>
  useQuery({
    queryKey: [...detailKeys.activities(id), page],
    queryFn: () => service.activities(id, page),
    enabled: !!id,
    placeholderData: (previous) => previous,
  });

export const useStudentSms = (id) =>
  useQuery({ queryKey: detailKeys.sms(id), queryFn: () => service.smsHistory(id), enabled: !!id });

export const usePaymentMethods = () =>
  useQuery({
    queryKey: detailKeys.paymentMethods,
    queryFn: service.paymentMethods,
    staleTime: 5 * 60_000,
  });

export const useReasons = (kind) =>
  useQuery({
    queryKey: detailKeys.reasons(kind),
    queryFn: () => service.reasons(kind),
    staleTime: 5 * 60_000,
  });

export const useSmsTemplates = (enabled = true) =>
  useQuery({ queryKey: detailKeys.smsTemplates, queryFn: service.smsTemplates, enabled });

export const useStudentAttendance = (studentId, groupId, month) =>
  useQuery({
    queryKey: detailKeys.attendance(studentId, groupId, month),
    queryFn: () => service.attendance({ studentId, groupId, month }),
    enabled: !!studentId && !!groupId,
    placeholderData: (previous) => previous,
  });

export const useStudentTasks = (id) =>
  useQuery({ queryKey: detailKeys.tasks(id), queryFn: () => service.tasks(id), enabled: !!id });

export const useTaskAssignees = (enabled = true) =>
  useQuery({
    queryKey: detailKeys.assignees,
    queryFn: service.taskAssignees,
    enabled,
    staleTime: 5 * 60_000,
  });

export const useStudentCalls = (id) =>
  useQuery({ queryKey: detailKeys.calls(id), queryFn: () => service.calls(id), enabled: !!id });

export const useStudentLtv = (id) =>
  useQuery({ queryKey: detailKeys.ltv(id), queryFn: () => service.ltv(id), enabled: !!id });

export const useUngroupedPayments = (id) =>
  useQuery({
    queryKey: detailKeys.ungrouped(id),
    queryFn: () => service.ungroupedPayments(id),
    enabled: !!id,
  });

export const useActivatePreview = (studentGroupId, date, enabled = true) =>
  useQuery({
    queryKey: ['activate-preview', studentGroupId, date],
    queryFn: () => service.activatePreview({ studentGroupId, date }),
    enabled: enabled && !!studentGroupId,
    placeholderData: (previous) => previous,
  });

export const useReturnPreview = (studentGroupId, date) =>
  useQuery({
    queryKey: ['return-to-group-preview', studentGroupId, date],
    queryFn: () => service.returnToGroup({ studentGroupId, date, preview: true }),
    enabled: !!studentGroupId,
    retry: false,
  });

export const useRecalcPreview = (studentGroupId, date, enabled = true) =>
  useQuery({
    queryKey: ['recalc-preview', studentGroupId, date],
    queryFn: () => service.recalcPreview({ studentGroupId, date }),
    enabled: enabled && !!studentGroupId && !!date,
    placeholderData: (previous) => previous,
  });

export const useStudentSearch = (search, enabled) =>
  useQuery({
    queryKey: ['students', 'search', search],
    queryFn: () => service.searchStudents(search),
    enabled,
    placeholderData: (previous) => previous,
  });

/**
 * Talaba bilan bog'liq har qanday o'zgarishdan keyin: talaba, uning moliyasi, tarixi,
 * ro'yxatlar va dashboard qayta yuklanadi.
 */
function useStudentMutation(mutationFn, studentId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student'] });
      queryClient.invalidateQueries({ queryKey: ['student-payments', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-notes', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-activities', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-sms', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-attendance', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-tasks', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-ltv', studentId] });
      queryClient.invalidateQueries({ queryKey: ['student-ungrouped', studentId] });
      queryClient.invalidateQueries({ queryKey: ['activate-preview'] });
      queryClient.invalidateQueries({ queryKey: ['recalc-preview'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export const useEditStudent = (id) =>
  useStudentMutation((payload) => service.edit(id, payload), id);
export const useArchiveStudent = (id) => useStudentMutation(service.archive, id);
export const useRestoreStudent = (id) => useStudentMutation(() => service.restore(id), id);

export const useEnroll = (id) => useStudentMutation(service.enroll, id);
export const useActivateInGroup = (id) => useStudentMutation(service.activateInGroup, id);
export const useFreezeInGroup = (id) => useStudentMutation(service.freezeInGroup, id);
export const useUnenroll = (id) => useStudentMutation(service.unenroll, id);
export const useTransferStudent = (id) => useStudentMutation(service.transfer, id);
export const useSetEnrolledDate = (id) => useStudentMutation(service.setEnrolledDate, id);
export const useSetTrial = (id) => useStudentMutation(service.setTrial, id);
export const useReturnToGroup = (id) => useStudentMutation(service.returnToGroup, id);
export const useCancelScheduledExit = (id) => useStudentMutation(service.cancelScheduledExit, id);

export const useMarkAttendance = (id) => useStudentMutation(service.markAttendance, id);
export const useUpdateAttendance = (id) => useStudentMutation(service.updateAttendance, id);
export const useDeleteAttendance = (id) => useStudentMutation(service.deleteAttendance, id);

export const useCreateTask = (id) => useStudentMutation(service.createTask, id);
export const useCompleteTask = (id) => useStudentMutation(service.completeTask, id);
export const useReopenTask = (id) => useStudentMutation(service.reopenTask, id);
export const useDeleteTask = (id) => useStudentMutation(service.deleteTask, id);

export const useUploadProof = (id) =>
  useStudentMutation(({ paymentId, file }) => service.uploadProof(id, paymentId, file), id);
export const useDeleteProof = (id) => useStudentMutation(service.deleteProof, id);
export const useAttachPayments = (id) =>
  useStudentMutation((payload) => service.attachPayments(id, payload), id);

export const useCreateNote = (id) => useStudentMutation(service.createNote, id);
export const useUpdateNote = (id) => useStudentMutation(service.updateNote, id);
export const useDeleteNote = (id) => useStudentMutation(service.deleteNote, id);
export const useHideNotePreview = (id) => useStudentMutation(service.hideNotePreview, id);
export const useSendSms = (id) => useStudentMutation(service.sendSms, id);

export const useCreatePayment = (id) =>
  useStudentMutation((payload) => service.createPayment(id, payload), id);
export const useUpdatePayment = (id) =>
  useStudentMutation(
    ({ paymentId, ...payload }) => service.updatePayment(id, paymentId, payload),
    id,
  );
export const useDeletePayment = (id) =>
  useStudentMutation((paymentId) => service.deletePayment(id, paymentId), id);
export const useCreateDebt = (id) =>
  useStudentMutation((payload) => service.createDebt(id, payload), id);
export const useCreateDeduction = (id) =>
  useStudentMutation((payload) => service.createDeduction(id, payload), id);
export const useTransferToGroup = (id) =>
  useStudentMutation((payload) => service.transferToGroup(id, payload), id);
export const useTransferToStudent = (id) =>
  useStudentMutation((payload) => service.transferToStudent(id, payload), id);
export const useCreateDiscount = (id) =>
  useStudentMutation((payload) => service.createDiscount(id, payload), id);
export const useDeleteDiscount = (id) =>
  useStudentMutation((discountId) => service.deleteDiscount(id, discountId), id);

export function useCreateReason(kind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name) => service.createReason({ kind, name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: detailKeys.reasons(kind) }),
  });
}
