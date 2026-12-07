// Centraliza el manejo de errores de toda la API sin exponer detalles internos en producción
const errorHandler = (err, req, res, _next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[ERROR] ${req.method} ${req.path}`, err.code || err.status || 500, err.message)
  }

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
  // PostgreSQL invalid text representation (UUID/numeric syntax)
  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Formato de parámetro inválido' })
  }
  // Body JSON malformado o demasiado grande
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Cuerpo JSON malformado' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Solicitud excede el tamaño máximo permitido' })
  }

  const status  = err.status || err.statusCode || 500
  const isProd  = process.env.NODE_ENV === 'production'
  const message = status >= 500 && isProd
    ? 'Error interno del servidor'
    : (err.message || 'Error interno del servidor')

  res.status(status).json({
    error: message,
    ...(err.code && status < 500 ? { code: err.code } : {}),
    ...(!isProd && status >= 500 ? { stack: err.stack } : {}),
  })
}

// Rutas no encontradas
const notFound = (req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.path}` })
}

module.exports = { errorHandler, notFound }
