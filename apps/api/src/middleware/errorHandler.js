// Centraliza el manejo de errores de toda la API
const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}`, err)

  // PostgreSQL unique violation
  if (err.code === '23505') {
    const field = err.detail?.match(/\((.+?)\)/)?.[1] || 'campo'
    return res.status(409).json({ error: `Ya existe un registro con ese ${field}` })
  }
  // PostgreSQL foreign key violation
  if (err.code === '23503') {
    return res.status(409).json({ error: 'No se puede eliminar: tiene registros relacionados' })
  }
  // PostgreSQL check constraint
  if (err.code === '23514') {
    return res.status(400).json({ error: 'Valor fuera del rango permitido' })
  }

  const status  = err.status || err.statusCode || 500
  const message = err.message || 'Error interno del servidor'

  res.status(status).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  })
}

// Rutas no encontradas
const notFound = (req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` })
}

module.exports = { errorHandler, notFound }
