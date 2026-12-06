/**
 * Mock: bildirishnoma hodisalari katalogi (prod sozlamalar sahifasidagi tartib).
 * `!` — qulflangan (har doim keladi). Nomi i18n'da bo'lmaganlar uchun server nomi beriladi.
 */
export const NOTIFICATION_CATEGORIES = ['finance', 'students', 'staff', 'education', 'system'];

const CATALOG = {
  finance: [
    'payment_received',
    'payment_refunded',
    'student_debt_created',
    'expense_created',
    '!fund_transfer_received',
    'fund_transfer_approved',
    'fund_transfer_rejected',
    'fund_transfer_edited',
    '!fund_transfer_change_requested',
    'fund_transfer_change_rejected',
    'fund_collected',
  ],
  students: [
    'student_created',
    'student_enrolled',
    'student_withdrawn',
    'student_frozen',
    'lead_created',
    'lead_task_assigned',
    'lead_assigned',
    'lead_handover_requested',
    'lead_handover_accepted',
    'lead_handover_declined',
    'lead_call_reminder',
    'lead_taken',
    'lead_queue_alert',
    'lead_task_due',
    'lead_chat_message',
    'lead_chat_linked',
    'student_task_assigned',
    'student_task_due',
    "owner_change_decided:Mas'ul almashtirish arizasi bo'yicha qaror",
    "owner_change_review:Mas'ul almashtirish: rahbar qarori kerak",
    'merge_claim_decided',
    'merge_claim_review',
    "partner_check_decided:Sherik tekshiruvi bo'yicha qaror",
    'partner_check_review:Sherik tekshiruvi: rahbar qarori kerak',
    'marketing_agent_handoff',
    'marketing_agent_pending',
  ],
  staff: [
    'salary_paid',
    'quality_finding_important',
    'quality_warning',
    'quality_monthly_summary',
    'call_quality_weekly',
    'call_quality_dispute',
    'call_quality_dispute_resolved',
    'call_quality_request',
    'call_quality_request_resolved',
    '!salary_receipt_reminder',
    'salary_receipt_disputed',
    'davomat_suspicious',
    'davomat_denied',
    'davomat_request',
    'davomat_late_notice',
    'davomat_face_review',
    'proposal_new',
    'suggestion_replied',
    'proposal_reminder',
    "survey_new:Yangi so'rovnoma",
    "survey_reminder:So'rovnomaga javob kutilmoqda",
  ],
  education: ['group_created', 'group_module_started'],
  system: [
    'import_finished',
    'proposal_answered',
    'sms_balance_low',
    'sms_failed',
    '!announcement',
    'call_quality_limit',
    'marketing_rule',
    'marketing_weekly',
    'marketing_connection_warn',
    'marketing_post_failed',
    'marketing_suggestion',
    'ai_budget_limit:Firdavs: oylik AI sarfi chegarasi',
    'ai_assistant_message:Firdavs sizga yozdi',
  ],
};

/** [{ event, category, label, locked, in_app }] */
export const buildPreferences = (disabled = []) =>
  Object.entries(CATALOG).flatMap(([category, entries]) =>
    entries.map((entry) => {
      const locked = entry.startsWith('!');
      const [event, label = event] = entry.replace(/^!/, '').split(':');
      return { event, category, label, locked, in_app: locked || !disabled.includes(event) };
    }),
  );
