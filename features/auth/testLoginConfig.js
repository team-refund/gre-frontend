export function isTestLoginEnabled() {
  return process.env.NODE_ENV === 'development' || process.env.TEST_LOGIN_ENABLED === 'true';
}
