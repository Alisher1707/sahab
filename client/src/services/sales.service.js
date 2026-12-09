import { api } from '@/services/api';

const unwrap = (response) => response.data;

/** Sotuv: varonkalar, bosqichlar, bo'limlar, doska, lidlar, izohlar va vazifalar (prod `/sales/...`) */
export const salesService = {
  /* Varonkalar */
  listPipelines: () =>
    api.get('/sales/pipelines/', { params: { is_archived: false } }).then(unwrap),
  pipeline: (id) => api.get(`/sales/pipelines/${id}/`).then(unwrap),
  createPipeline: (body) => api.post('/sales/pipelines/', body).then(unwrap),
  updatePipeline: ({ id, ...body }) => api.patch(`/sales/pipelines/${id}/`, body).then(unwrap),
  deletePipeline: (id) => api.delete(`/sales/pipelines/${id}/`).then(unwrap),
  /** Tartibni o'zgartirish: before_id / after_id — qo'shni varonkalar */
  reorderPipeline: ({ id, before_id, after_id }) =>
    api.post(`/sales/pipelines/${id}/reorder/`, { before_id, after_id }).then(unwrap),

  /* Doska */
  board: (id, params) => api.get(`/sales/pipelines/${id}/board/`, { params }).then(unwrap),
  stageLeads: (id, params) => api.get(`/sales/stages/${id}/leads/`, { params }).then(unwrap),

  /* Bosqichlar va bo'limlar */
  createStage: (body) => api.post('/sales/stages/', body).then(unwrap),
  updateStage: ({ id, ...body }) => api.patch(`/sales/stages/${id}/`, body).then(unwrap),
  deleteStage: (id) => api.delete(`/sales/stages/${id}/`).then(unwrap),
  reorderStage: ({ id, before_id, after_id }) =>
    api.post(`/sales/stages/${id}/reorder/`, { before_id, after_id }).then(unwrap),
  createSection: (body) => api.post('/sales/sections/', body).then(unwrap),
  updateSection: ({ id, ...body }) => api.patch(`/sales/sections/${id}/`, body).then(unwrap),
  deleteSection: (id) => api.delete(`/sales/sections/${id}/`).then(unwrap),

  /* Lidlar */
  lead: (id) => api.get(`/sales/leads/${id}/`).then(unwrap),
  createLead: (body) => api.post('/sales/leads/', body).then(unwrap),
  updateLead: ({ id, ...body }) => api.patch(`/sales/leads/${id}/`, body).then(unwrap),
  moveLead: ({ id, ...body }) => api.post(`/sales/leads/${id}/move/`, body).then(unwrap),
  deleteLead: (id) => api.delete(`/sales/leads/${id}/`).then(unwrap),
  duplicateLead: ({ id, stage }) =>
    api.post(`/sales/leads/${id}/duplicate/`, { stage }).then(unwrap),
  bulkMove: (body) => api.post('/sales/leads/bulk/move/', body).then(unwrap),
  bulkAssign: (body) => api.post('/sales/leads/bulk/assign/', body).then(unwrap),
  bulkTags: (body) => api.post('/sales/leads/bulk/tags/', body).then(unwrap),
  bulkDelete: (body) => api.post('/sales/leads/bulk/delete/', body).then(unwrap),
  searchLeads: (q) => api.get('/sales/leads/search/', { params: { q } }).then(unwrap),
  activity: (id) => api.get(`/sales/leads/${id}/activity/`).then(unwrap),
  addNote: ({ lead, text }) => api.post(`/sales/leads/${lead}/notes/`, { text }).then(unwrap),
  updateNote: ({ id, text }) => api.patch(`/sales/notes/${id}/`, { text }).then(unwrap),
  deleteNote: (id) => api.delete(`/sales/notes/${id}/`).then(unwrap),
  addTask: ({ lead, ...body }) => api.post(`/sales/leads/${lead}/tasks/`, body).then(unwrap),
  updateTask: ({ id, ...body }) => api.patch(`/sales/tasks/${id}/`, body).then(unwrap),
  completeTask: ({ id, ...body }) => api.post(`/sales/tasks/${id}/complete/`, body).then(unwrap),
  deleteTask: (id) => api.delete(`/sales/tasks/${id}/`).then(unwrap),

  /* Ro'yxatlar */
  responsibleOptions: () => api.get('/sales/leads/responsible-options/').then(unwrap),
  sources: () => api.get('/sales/sources/').then(unwrap),
  tags: () => api.get('/sales/tags/').then(unwrap),
  createTag: (body) => api.post('/sales/tags/', body).then(unwrap),
  updateTag: ({ id, ...body }) => api.patch(`/sales/tags/${id}/`, body).then(unwrap),
  deleteTag: (id) => api.delete(`/sales/tags/${id}/`).then(unwrap),
  createSource: (body) => api.post('/sales/sources/', body).then(unwrap),
  updateSource: ({ id, ...body }) => api.patch(`/sales/sources/${id}/`, body).then(unwrap),
  deleteSource: (id) => api.delete(`/sales/sources/${id}/`).then(unwrap),

  /* Lid manbalari: kanallar holati va sayt formalari */
  integrations: () => api.get('/sales/integrations/standards/').then(unwrap),
  webForms: () => api.get('/sales/website/forms/').then(unwrap),
  createWebForm: (body) => api.post('/sales/website/forms/', body).then(unwrap),
  updateWebForm: ({ id, ...body }) => api.patch(`/sales/website/forms/${id}/`, body).then(unwrap),
  deleteWebForm: (id) => api.delete(`/sales/website/forms/${id}/`).then(unwrap),
  webFormEvents: (id) => api.get(`/sales/website/forms/${id}/events/`).then(unwrap),

  /* Ijtimoiy tarmoqlar (prod `/marketing/social/...`) */
  socialSummary: () => api.get('/marketing/social/summary/').then(unwrap),
  socialSettings: () => api.get('/marketing/social/settings/').then(unwrap),
  updateSocialSettings: (body) => api.put('/marketing/social/settings/', body).then(unwrap),
  socialReplies: (params) => api.get('/marketing/social/replies/', { params }).then(unwrap),
  approveReply: ({ id, text }) =>
    api
      .post(`/marketing/social/replies/${id}/approve/`, text !== undefined ? { text } : {})
      .then(unwrap),
  rejectReply: (id) => api.post(`/marketing/social/replies/${id}/reject/`).then(unwrap),
  replyVerdict: ({ id, correct, reason }) =>
    api
      .post(`/marketing/social/replies/${id}/verdict/`, { correct, reason: reason ?? '' })
      .then(unwrap),
  socialBackfill: () => api.get('/marketing/social/backfill/').then(unwrap),
  startSocialBackfill: () => api.post('/marketing/social/backfill/').then(unwrap),
  commentRules: () => api.get('/marketing/comment-rules/').then(unwrap),
  createCommentRule: (body) => api.post('/marketing/comment-rules/', body).then(unwrap),
  updateCommentRule: ({ id, ...body }) =>
    api.patch(`/marketing/comment-rules/${id}/`, body).then(unwrap),
  deleteCommentRule: (id) => api.delete(`/marketing/comment-rules/${id}/`).then(unwrap),
  commentEvents: (params) => api.get('/marketing/comment-events/', { params }).then(unwrap),

  /* Yozishmalar */
  chats: (params) => api.get('/sales/chats/', { params }).then(unwrap),

  /* Chiqib ketganlar */
  withdrawn: (params) => api.get('/management/withdrawn-students/', { params }).then(unwrap),
  updateWithdrawn: ({ id, ...body }) =>
    api.patch(`/management/withdrawn-students/${id}/`, body).then(unwrap),

  /* Sotuv hisoboti */
  report: (params) => api.get('/sales/report/', { params }).then(unwrap),
  reportLeads: (params) => api.get('/sales/report/leads/', { params }).then(unwrap),

  /* O'zgarishlar tarixi */
  settingsHistory: (params) => api.get('/sales/settings-history/', { params }).then(unwrap),
  revertSettings: (body) => api.post('/sales/settings-history/revert/', body).then(unwrap),
};
