export function canAccessEvent(user, event) {
  const userId = (user._id ?? user.id).toString();
  return user.role === 'admin'
    || event.orgId.toString() === userId
    || event.verifierIds.some((verifierId) => verifierId.toString() === userId);
}
