/**
 * FICHIER : modules/gderpi/backend/middleware/handleGderpiPlanUploadError.js
 * RÔLE : Intercepte les erreurs multer des plans article.
 */

const { MAX_BYTES } = require('./createGderpiPlanUpload');

function handleGderpiPlanUploadError(uploadMiddleware) {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: `Plan trop volumineux (max ${Math.round(MAX_BYTES / (1024 * 1024))} Mo).`
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Erreur lors de la réception du plan'
      });
    });
  };
}

module.exports = { handleGderpiPlanUploadError };
