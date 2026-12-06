#!/usr/bin/env python3
"""
TuFarmacia Pro — Generador de Facturas PDF
Recibe JSON por stdin con { order, tempFile }
Genera un PDF profesional y lo guarda en tempFile
"""

import sys
import json
from decimal import Decimal
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white, black
from reportlab.pdfgen import canvas
from reportlab.platypus import Table, TableStyle
from reportlab.lib import colors

# ── Paleta TuFarmacia ─────────────────────────────────────────────────────────
GREEN      = HexColor('#18b876')
GREEN_DARK = HexColor('#0f7d50')
GREEN_LIGHT= HexColor('#e8faf2')
BLUE       = HexColor('#2172e5')
GRAY_DARK  = HexColor('#1a1a2e')
GRAY_MID   = HexColor('#4a4a6a')
GRAY_LIGHT = HexColor('#f1f5f9')
GRAY_LINE  = HexColor('#e2e8f0')
TEXT_MUTED = HexColor('#64748b')
RED        = HexColor('#ef4444')
ORANGE     = HexColor('#f97316')

W, H = A4  # 595.27 x 841.89 pt

def format_currency(value):
    try:
        v = float(value)
        return f"RD${v:,.2f}"
    except:
        return f"RD$0.00"

def format_date(iso_str):
    try:
        dt = datetime.fromisoformat(str(iso_str).replace('Z', '+00:00'))
        months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']
        return f"{dt.day} {months[dt.month-1]} {dt.year}, {dt.hour:02d}:{dt.minute:02d}"
    except:
        return str(iso_str)[:16]

STATUS_COLORS = {
    'Pendiente':  ORANGE,
    'Confirmado': BLUE,
    'Enviado':    BLUE,
    'Entregado':  GREEN,
    'Cancelado':  RED,
}

def draw_invoice(c, order):
    margin = 20 * mm
    content_w = W - 2 * margin
    y = H - margin

    # ── Header — fondo verde ──────────────────────────────────────────────────
    c.setFillColor(GREEN)
    c.rect(0, H - 52*mm, W, 52*mm, fill=1, stroke=0)

    # Logo cruz
    cx, cy = margin + 10*mm, H - 26*mm
    c.setFillColor(white)
    c.setStrokeColor(white)
    c.setLineWidth(3)
    c.roundRect(cx - 6*mm, cy - 6*mm, 12*mm, 12*mm, 2*mm, fill=1, stroke=0)
    c.setFillColor(GREEN)
    c.setLineWidth(2)
    c.rect(cx - 1.5*mm, cy - 4*mm, 3*mm, 8*mm, fill=1, stroke=0)
    c.rect(cx - 4*mm, cy - 1.5*mm, 8*mm, 3*mm, fill=1, stroke=0)

    # Nombre empresa
    c.setFillColor(white)
    c.setFont('Helvetica-Bold', 22)
    c.drawString(cx + 8*mm, cy + 2*mm, 'TuFarmacia')
    c.setFont('Helvetica', 9)
    c.drawString(cx + 8*mm, cy - 5*mm, 'Tu farmacia de confianza en República Dominicana')

    # Bloque FACTURA (derecha del header)
    c.setFont('Helvetica-Bold', 28)
    order_num = order.get('order_number') or order.get('id','')[:8].upper()
    c.drawRightString(W - margin, H - 20*mm, 'FACTURA')
    c.setFont('Helvetica-Bold', 13)
    c.setFillColor(HexColor('#d4f7e8'))
    c.drawRightString(W - margin, H - 30*mm, f'#{order_num}')
    c.setFont('Helvetica', 9)
    c.drawRightString(W - margin, H - 38*mm, f'Fecha: {format_date(order.get("created_at",""))}')

    y = H - 56*mm

    # ── Datos del cliente + entrega ───────────────────────────────────────────
    c.setFillColor(GRAY_LIGHT)
    c.roundRect(margin, y - 34*mm, content_w, 34*mm, 2*mm, fill=1, stroke=0)

    col_w = content_w / 2 - 3*mm
    # Columna izquierda — cliente
    c.setFillColor(GREEN)
    c.setFont('Helvetica-Bold', 8)
    c.drawString(margin + 4*mm, y - 7*mm, 'DATOS DEL CLIENTE')
    c.setFillColor(GRAY_DARK)
    c.setFont('Helvetica-Bold', 11)
    name = order.get('delivery_name') or order.get('user_name','Cliente')
    c.drawString(margin + 4*mm, y - 14*mm, name[:40])
    c.setFont('Helvetica', 9)
    c.setFillColor(GRAY_MID)
    c.drawString(margin + 4*mm, y - 20*mm, order.get('user_email',''))
    phone = order.get('delivery_phone','')
    if phone: c.drawString(margin + 4*mm, y - 26*mm, f'Tel: {phone}')

    # Columna derecha — dirección
    rx = margin + col_w + 6*mm
    c.setFillColor(GREEN)
    c.setFont('Helvetica-Bold', 8)
    c.drawString(rx, y - 7*mm, 'DIRECCIÓN DE ENTREGA')
    c.setFillColor(GRAY_DARK)
    c.setFont('Helvetica', 9)
    addr  = order.get('delivery_address','')
    sector = order.get('delivery_sector','')
    city   = order.get('delivery_city','Santo Domingo')
    c.drawString(rx, y - 14*mm, (addr or '')[:50])
    if sector: c.drawString(rx, y - 20*mm, f'{sector}, {city}')
    else:      c.drawString(rx, y - 20*mm, city)

    y -= 38*mm

    # ── Estado + método de pago ───────────────────────────────────────────────
    status = order.get('status','Pendiente')
    status_color = STATUS_COLORS.get(status, GRAY_MID)
    pay_method = order.get('payment_method', order.get('paymentMethod','card'))
    pay_label = {'card':'💳 Tarjeta de crédito/débito','cash':'💵 Efectivo','transfer':'🏦 Transferencia bancaria'}.get(pay_method, pay_method)

    c.setFillColor(status_color)
    c.roundRect(margin, y - 8*mm, 40*mm, 7*mm, 1.5*mm, fill=1, stroke=0)
    c.setFillColor(white)
    c.setFont('Helvetica-Bold', 9)
    c.drawCentredString(margin + 20*mm, y - 5.5*mm, status.upper())

    c.setFillColor(GRAY_MID)
    c.setFont('Helvetica', 9)
    c.drawString(margin + 45*mm, y - 5.5*mm, f'Pago: {pay_label}')

    y -= 14*mm

    # ── Tabla de productos ────────────────────────────────────────────────────
    c.setFillColor(GRAY_DARK)
    c.setFont('Helvetica-Bold', 11)
    c.drawString(margin, y, 'Detalle del pedido')
    y -= 5*mm

    items = order.get('items', [])
    col_widths = [72*mm, 25*mm, 28*mm, 30*mm, 32*mm]
    headers = ['Producto', 'SKU', 'Precio unit.', 'Cant.', 'Subtotal']

    table_data = [headers]
    for item in items:
        name_str = str(item.get('product_name') or item.get('name',''))[:40]
        sku_str  = str(item.get('product_sku')  or item.get('sku',''))
        price    = float(item.get('price_at_sale') or item.get('price', 0))
        qty      = int(item.get('quantity') or item.get('qty', 1))
        subtotal = float(item.get('subtotal', price * qty))
        table_data.append([
            name_str, sku_str,
            format_currency(price),
            str(qty),
            format_currency(subtotal),
        ])

    t = Table(table_data, colWidths=col_widths)
    t.setStyle(TableStyle([
        # Header
        ('BACKGROUND',  (0,0), (-1,0), GREEN),
        ('TEXTCOLOR',   (0,0), (-1,0), white),
        ('FONTNAME',    (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE',    (0,0), (-1,0), 9),
        ('BOTTOMPADDING',(0,0),(-1,0), 6),
        ('TOPPADDING',  (0,0), (-1,0), 6),
        # Data rows
        ('FONTNAME',    (0,1), (-1,-1), 'Helvetica'),
        ('FONTSIZE',    (0,1), (-1,-1), 8.5),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [white, GRAY_LIGHT]),
        ('BOTTOMPADDING',(0,1),(-1,-1), 5),
        ('TOPPADDING',  (0,1), (-1,-1), 5),
        # Alignment
        ('ALIGN',       (2,0), (-1,-1), 'RIGHT'),
        ('ALIGN',       (3,0), (3,-1), 'CENTER'),
        # Grid
        ('GRID',        (0,0), (-1,-1), 0.3, GRAY_LINE),
        ('LINEBELOW',   (0,0), (-1,0), 1, GREEN_DARK),
        # Rounded corners via padding
        ('LEFTPADDING', (0,0), (0,-1), 6),
        ('RIGHTPADDING',(-1,0),(-1,-1), 6),
    ]))

    t.wrapOn(c, content_w, H)
    table_h = t._height
    t.drawOn(c, margin, y - table_h)
    y -= table_h + 6*mm

    # ── Totales ───────────────────────────────────────────────────────────────
    totals_x = W - margin - 70*mm
    totals_w = 70*mm

    def draw_total_row(label, value, bold=False, color=GRAY_DARK, bg=None, size=9):
        nonlocal y
        if bg:
            c.setFillColor(bg)
            c.rect(totals_x, y - 6*mm, totals_w, 7*mm, fill=1, stroke=0)
        c.setFillColor(color)
        font = 'Helvetica-Bold' if bold else 'Helvetica'
        c.setFont(font, size)
        c.drawString(totals_x + 3*mm, y - 4*mm, label)
        c.drawRightString(W - margin - 2*mm, y - 4*mm, value)
        y -= 7*mm

    subtotal  = float(order.get('subtotal', 0))
    tax       = float(order.get('tax_amount', 0))
    shipping  = float(order.get('shipping_amount', 0))
    total     = float(order.get('total', subtotal + tax + shipping))

    draw_total_row('Subtotal:', format_currency(subtotal))
    draw_total_row('ITBIS (18%):', format_currency(tax))
    ship_label = 'Envío gratis' if shipping == 0 else format_currency(shipping)
    draw_total_row('Envío:', ship_label, color=GREEN if shipping == 0 else GRAY_DARK)
    c.setFillColor(GRAY_LINE)
    c.rect(totals_x, y - 0.5*mm, totals_w, 0.4*mm, fill=1, stroke=0)
    y -= 3*mm
    draw_total_row('TOTAL:', format_currency(total), bold=True, color=GREEN, bg=GREEN_LIGHT, size=12)

    # ── ITBIS disclaimer ──────────────────────────────────────────────────────
    y -= 4*mm
    c.setFillColor(TEXT_MUTED)
    c.setFont('Helvetica', 7.5)
    c.drawString(margin, y, 'ITBIS incluido según Ley 11-92 de República Dominicana. NCF: B0100000001')

    # ── Notas del pedido ──────────────────────────────────────────────────────
    notes = order.get('notes')
    if notes:
        y -= 8*mm
        c.setFillColor(HexColor('#fef9c3'))
        c.roundRect(margin, y - 12*mm, content_w, 12*mm, 1.5*mm, fill=1, stroke=0)
        c.setFillColor(HexColor('#92400e'))
        c.setFont('Helvetica-Bold', 8)
        c.drawString(margin + 3*mm, y - 4*mm, 'Notas:')
        c.setFont('Helvetica', 8)
        c.drawString(margin + 18*mm, y - 4*mm, str(notes)[:120])
        y -= 16*mm

    # ── Footer ────────────────────────────────────────────────────────────────
    footer_y = 18*mm
    c.setFillColor(GRAY_LINE)
    c.rect(margin, footer_y + 4*mm, content_w, 0.3*mm, fill=1, stroke=0)

    c.setFillColor(TEXT_MUTED)
    c.setFont('Helvetica', 7.5)
    c.drawCentredString(W/2, footer_y + 1*mm,
        'TuFarmacia · Santo Domingo, República Dominicana · (809) 555-0100 · hola@tufarmacia.com')
    c.drawCentredString(W/2, footer_y - 3*mm,
        'Este documento es una factura oficial. Guárdela para sus registros.')

    # Número de página
    c.setFont('Helvetica', 7)
    c.drawRightString(W - margin, footer_y - 3*mm, 'Página 1 de 1')

def main():
    raw = sys.stdin.read()
    data = json.loads(raw)
    order    = data['order']
    out_path = data['tempFile']

    c = canvas.Canvas(out_path, pagesize=A4)
    c.setTitle(f"Factura {order.get('order_number','')}")
    c.setAuthor('TuFarmacia Pro')
    c.setSubject('Factura de compra')

    draw_invoice(c, order)
    c.save()

    print(f"OK:{out_path}", flush=True)

if __name__ == '__main__':
    main()
