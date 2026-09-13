/**
 * Create generated files resource
 * @param {SessionManager} sessionManager - Session manager instance
 * @returns {Object} Generated files resource data
 */
export function createFilesResource(sessionManager) {
  const session = sessionManager.getSession();

  // Group files by type
  const filesByType = session.generatedFiles.reduce((acc, file) => {
    if (!acc[file.type]) {
      acc[file.type] = [];
    }
    acc[file.type].push(file);
    return acc;
  }, {});

  // Calculate statistics
  const statistics = {
    total: session.generatedFiles.length,
    pending: session.generatedFiles.filter(f => f.status === 'pending').length,
    written: session.generatedFiles.filter(f => f.status === 'written').length,
    error: session.generatedFiles.filter(f => f.status === 'error').length,
  };

  return {
    files: session.generatedFiles,
    filesByType,
    statistics,
    serverFiles: session.generatedFiles.filter(f =>
      f.path.includes('/server/') || f.path.includes('/database/')
    ),
    clientFiles: session.generatedFiles.filter(f =>
      f.path.includes('/client/')
    ),
  };
}







