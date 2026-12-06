/**
 * PDF Service — genera facturas profesionales usando un script Python + reportlab.
 * Node.js llama al script con los datos del pedido como JSON vía stdin.
 * El PDF resultante se devuelve como buffer.
 */

const { execFile, spawn } = require('child_process')
const path = require('path')
const fs   = require('fs')
const os   = require('os')

const PYTHON_SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'generate_invoice.py')

/**
 * Genera un PDF de factura para un pedido.
 * @param {Object} order — datos completos del pedido (con items)
 * @returns {Promise<Buffer>} — buffer del PDF generado
 */
async function generateInvoicePDF(order) {
  return new Promise((resolve, reject) => {
    const tempFile = path.join(os.tmpdir(), `factura_${order.order_number || order.id}.pdf`)
    const jsonInput = JSON.stringify({ order, tempFile })

    const py = spawn('python3', [PYTHON_SCRIPT], {
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stderr = ''
    py.stderr.on('data', d => { stderr += d.toString() })

    py.stdin.write(jsonInput)
    py.stdin.end()

    py.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`PDF generation failed: ${stderr}`))
      }
      try {
        const buffer = fs.readFileSync(tempFile)
        fs.unlinkSync(tempFile)
        resolve(buffer)
      } catch (e) {
        reject(e)
      }
    })
  })
}

module.exports = { generateInvoicePDF }
