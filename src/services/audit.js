import AuditLog from '../models/AuditLog.js';

export function writeAuditLog({ req, action, passId, eventId, docType }) {
  return AuditLog.create({
    passId,
    eventId,
    actorId: req.user._id,
    actorRole: req.user.role,
    action,
    docType,
    ip: req.ip
  });
}
