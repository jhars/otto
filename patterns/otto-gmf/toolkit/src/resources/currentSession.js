/**
 * Create current session resource
 * @param {SessionManager} sessionManager - Session manager instance
 * @returns {Object} Session resource data
 */
export function createSessionResources(sessionManager) {
  const session = sessionManager.getSession();

  return {
    session,
    description: 'Current session state with full context',
    currentStep: session.currentStep,
    status: session.status,
    hasError: session.lastError !== null,
    errorMessage: session.lastError?.message,
    stepsSummary: {
      total: session.stepHistory.length,
      completed: session.stepHistory.map(s => s.step),
      current: session.currentStep,
    },
  };
}







