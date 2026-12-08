import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { groupDetailService as service } from '@/services/groupDetail.service';
import { studentsService } from '@/services/students.service';

export const groupKeys = {
  group: (id) => ['group', id],
  students: (id, ordering, showAll) => ['group-students', id, ordering ?? '', !!showAll],
  attendance: (id, month, ordering, showAll) => [
    'group-attendance',
    id,
    month ?? 'current',
    ordering ?? '',
    !!showAll,
  ],
  notes: (id) => ['group-notes', id],
  topics: (id, month) => ['group-topics', id, month ?? 'all'],
  discounts: (id) => ['group-discounts', id],
  exams: (id) => ['group-exams', id],
  examResults: (id) => ['exam-results', id],
  activities: (id) => ['group-activities', id],
  courses: ['courses'],
  rooms: (branchId) => ['rooms', branchId ?? 'all'],
  teachers: (branchId) => ['teachers', branchId ?? 'all'],
  tags: (branchId) => ['group-tags', branchId ?? 'all'],
};

export const useGroup = (id) =>
  useQuery({ queryKey: groupKeys.group(id), queryFn: () => service.get(id), enabled: !!id });

export const useGroupStudents = (id, { ordering, showAll } = {}) =>
  useQuery({
    queryKey: groupKeys.students(id, ordering, showAll),
    queryFn: () => service.students(id, { ordering, showAll }),
    enabled: !!id,
  });

export const useGroupAttendance = (id, { month, ordering, showAll } = {}) =>
  useQuery({
    queryKey: groupKeys.attendance(id, month, ordering, showAll),
    queryFn: () => service.attendance(id, { month, ordering, showAll }),
    enabled: !!id,
    placeholderData: (previous) => previous,
  });

export const useLessonTopics = (id, month) =>
  useQuery({
    queryKey: groupKeys.topics(id, month),
    queryFn: () => service.topics(id, month),
    enabled: !!id,
  });

export const useGroupDiscounts = (id) =>
  useQuery({
    queryKey: groupKeys.discounts(id),
    queryFn: () => service.discounts(id),
    enabled: !!id,
  });

export const useGroupExams = (id) =>
  useQuery({ queryKey: groupKeys.exams(id), queryFn: () => service.exams(id), enabled: !!id });

export const useExamResults = (id) =>
  useQuery({
    queryKey: groupKeys.examResults(id),
    queryFn: () => service.examResults(id),
    enabled: !!id,
  });

export const useAttendanceHistory = (id, page) =>
  useQuery({
    queryKey: ['group-attendance-history', id, page],
    queryFn: () => service.attendanceHistory(id, page),
    enabled: !!id,
    placeholderData: (previous) => previous,
  });

export const useGroupNotes = (id) =>
  useQuery({ queryKey: groupKeys.notes(id), queryFn: () => service.notes(id), enabled: !!id });

export const useGroupActivities = (id, page) =>
  useQuery({
    queryKey: [...groupKeys.activities(id), page],
    queryFn: () => service.activities(id, page),
    enabled: !!id,
    placeholderData: (previous) => previous,
  });

export const useCourses = () =>
  useQuery({ queryKey: groupKeys.courses, queryFn: service.courses, staleTime: 60_000 });
export const useRooms = (branchId) =>
  useQuery({
    queryKey: groupKeys.rooms(branchId),
    queryFn: () => service.rooms(branchId),
    staleTime: 60_000,
  });
export const useTeachers = (branchId) =>
  useQuery({
    queryKey: groupKeys.teachers(branchId),
    queryFn: () => service.teachers(branchId),
    staleTime: 60_000,
  });
export const useGroupTags = (branchId) =>
  useQuery({
    queryKey: groupKeys.tags(branchId),
    queryFn: () => service.groupTags(branchId),
    staleTime: 60_000,
  });

/** Guruhga oid har qanday o'zgarishdan keyin: guruh, ro'yxatlar, davomat, tarix yangilanadi */
function useGroupMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of [
        'group',
        'groups',
        'group-students',
        'group-attendance',
        'group-notes',
        'group-activities',
        'group-topics',
        'group-discounts',
        'group-exams',
        'group-attendance-history',
        'exam-results',
        'student-payments',
        'student',
        'students',
        'student-attendance',
        'dashboard',
      ]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}

export const useCreateGroup = () => useGroupMutation(service.create);
export const useUpdateGroup = (id) => useGroupMutation((payload) => service.update(id, payload));
export const useFinishGroup = () => useGroupMutation(service.finish);
export const useRestoreGroup = () => useGroupMutation(service.restore);
export const useArchiveGroup = () => useGroupMutation(service.archive);
export const useMarkGroupAttendance = () => useGroupMutation(service.markAttendance);
export const useUpdateGroupAttendance = () =>
  useGroupMutation(({ id, ...payload }) => service.updateAttendance(id, payload));
export const useDeleteGroupAttendance = () => useGroupMutation(service.deleteAttendance);
export const useCreateGroupNote = () => useGroupMutation(service.createNote);
export const useRescheduleLesson = () => useGroupMutation(service.reschedule);
export const useCreateGroupDiscount = () => useGroupMutation(service.createDiscount);
export const useSaveExam = () => useGroupMutation(service.saveExam);
export const useImportGroupStudents = () => useGroupMutation(service.importStudents);
export const useDeleteExam = () => useGroupMutation(service.deleteExam);
export const useSubmitExamResults = () => useGroupMutation(service.submitExamResults);
export const useUpdateGroupDiscount = () => useGroupMutation(service.updateDiscount);
export const useDeleteGroupDiscount = () => useGroupMutation(service.deleteDiscount);
export const useCancelLesson = () => useGroupMutation(service.cancelLesson);
export const useUncancelLesson = () => useGroupMutation(service.uncancelLesson);
export const useSaveTopic = () => useGroupMutation(service.saveTopic);
export const useDeleteTopic = () => useGroupMutation(service.deleteTopic);
export const useAssignSubstitute = () => useGroupMutation(service.assignSubstitute);
export const useRemoveSubstitute = () => useGroupMutation(service.removeSubstitute);
export const useDecideOverlap = () => useGroupMutation(service.decideOverlap);
/** Guruhga o'quvchilar qo'shish: { studentIds, groupIds, enrolledDate, status } */
export const useEnrollToGroup = () => useGroupMutation(studentsService.enrollMany);
export const useUpdateGroupNote = () => useGroupMutation(service.updateNote);
export const useDeleteGroupNote = () => useGroupMutation(service.deleteNote);
export const useHideGroupNotePreview = () => useGroupMutation(service.hideNotePreview);

function useReferenceMutation(mutationFn, key) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }),
  });
}

export const useCreateCourse = () => useReferenceMutation(service.createCourse, 'courses');
export const useCreateRoom = () => useReferenceMutation(service.createRoom, 'rooms');
export const useCreateTeacher = () => useReferenceMutation(service.createTeacher, 'teachers');
