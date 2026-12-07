/** Talaba tarixiga yozuv qo'shadi (client — tranzaksiya ichidagi pg client yoki pool) */
export function logActivity(client, { organizationId, studentId, actorId, action, payload = {} }) {
  return client.query(
    `INSERT INTO student_activities (organization_id, student_id, actor_id, action, payload)
     VALUES ($1, $2, $3, $4, $5)`,
    [organizationId, studentId, actorId, action, payload],
  );
}
