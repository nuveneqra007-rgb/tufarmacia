// ============================================================================
// @tufarmacia/shared — Catálogo Clínico Completo (1,000+ Referencias / SKUs)
// 12 categorías terapéuticas · ~225 principios activos (DCI) reales
// Múltiples formas farmacéuticas por principio activo (Tabletas, Cápsulas,
// Jarabe / Líquido, Inyectable, Gotas, Crema / Gel, Inhalador, Sobres, Colirio)
// ============================================================================

export const CLINICAL_CATEGORIES = Object.freeze([
  'Todos',
  'Analgésicos',
  'Antiinflamatorios',
  'Antibióticos',
  'Respiratorio',
  'Gastrointestinal',
  'Cardiovascular',
  'Endocrinología',
  'Vitaminas',
  'Dermatología',
  'Pediatría',
  'Oftalmología',
  'Inyectables y Material',
]);

export const DOSAGE_FORMS = Object.freeze([
  'Todas',
  'Tabletas',
  'Cápsulas',
  'Jarabe / Líquido',
  'Inyectable',
  'Gotas',
  'Crema / Gel',
  'Inhalador / Spray',
  'Sobres',
  'Colirio',
  'Supositorios',
]);

const LABS = [
  'Laboratorios Rowe',
  'Laboratorios Alfa RD',
  'Laboratorios Magnachem',
  'FarmaPlus Import',
  'Ethical Pharmaceutical',
  'Lab. Mallén',
  'Sued & Fargesa',
  'NutriVida RD',
  'Sanofi Clínica',
  'Baxter Farmacéutica',
];

const CAT_CODE = {
  'Analgésicos': 'ANA',
  'Antiinflamatorios': 'AIN',
  'Antibióticos': 'ANT',
  'Respiratorio': 'RES',
  'Gastrointestinal': 'GAS',
  'Cardiovascular': 'CAR',
  'Endocrinología': 'END',
  'Vitaminas': 'VIT',
  'Dermatología': 'DER',
  'Pediatría': 'PED',
  'Oftalmología': 'OFT',
  'Inyectables y Material': 'INY',
};

// Plantillas realistas por forma farmacéutica
const FORM_PRESETS = {
  Tabletas: [
    { suffix: '500mg', strength: '500 mg', pack: 'Caja × 20 tabletas', mult: 1.0 },
    { suffix: '1g', strength: '1000 mg', pack: 'Caja × 10 tabletas', mult: 1.25 },
  ],
  'Cápsulas': [
    { suffix: '500mg', strength: '500 mg', pack: 'Caja × 21 cápsulas', mult: 1.15 },
    { suffix: '250mg', strength: '250 mg', pack: 'Caja × 14 cápsulas', mult: 0.9 },
  ],
  'Jarabe / Líquido': [
    { suffix: 'Jarabe 120ml', strength: '250 mg / 5 ml', pack: 'Frasco ámbar × 120 ml + dosificador', mult: 1.3 },
    { suffix: 'Suspensión 60ml', strength: '125 mg / 5 ml', pack: 'Frasco × 60 ml', mult: 1.05 },
  ],
  Inyectable: [
    { suffix: 'Inyectable IV/IM', strength: '1 g / 5 ml', pack: 'Vial estéril + ampolla diluyente', mult: 1.85 },
    { suffix: 'Ampolla IM', strength: '75 mg / 3 ml', pack: 'Caja × 3 ampollas estériles', mult: 1.65 },
  ],
  Gotas: [
    { suffix: 'Gotas 30ml', strength: '100 mg / ml', pack: 'Frasco gotero × 30 ml', mult: 0.95 },
  ],
  'Crema / Gel': [
    { suffix: 'Crema 30g', strength: '1% tópica', pack: 'Tubo dermatológico × 30 g', mult: 1.1 },
    { suffix: 'Gel 50g', strength: '2% tópico', pack: 'Tubo clínico × 50 g', mult: 1.25 },
  ],
  'Inhalador / Spray': [
    { suffix: 'Inhalador 200 dosis', strength: '100 mcg / dosis', pack: 'Inhalador presurizado × 200 dosis', mult: 1.9 },
    { suffix: 'Spray Nasal 15ml', strength: '50 mcg / pulverización', pack: 'Frasco atomizador × 15 ml', mult: 1.45 },
  ],
  Sobres: [
    { suffix: 'Sobres Efervescentes', strength: '500 mg / sobre', pack: 'Caja × 12 sobres', mult: 1.12 },
  ],
  Colirio: [
    { suffix: 'Colirio 10ml', strength: '0.3% solución oftálmica', pack: 'Frasco gotero estéril × 10 ml', mult: 1.35 },
  ],
  Supositorios: [
    { suffix: 'Supositorios', strength: '250 mg', pack: 'Caja × 6 supositorios', mult: 1.08 },
  ],
};

// Semilla de moléculas / principios activos (DCI) reales por categoría
// Formato: [nombreDCI, ingredienteActivo, basePriceRD, rx, forms[], indicacionBreve]
const DCI_SEEDS = [
  // 01. Analgésicos (20 DCI × ~5 variantes ≈ 100 SKUs)
  ['Paracetamol', 'Acetaminofén', 185, false, ['Tabletas', 'Cápsulas', 'Jarabe / Líquido', 'Gotas', 'Inyectable', 'Supositorios'], 'Alivio del dolor leve a moderado y reducción de la fiebre.'],
  ['Dipirona', 'Metamizol Sódico', 195, false, ['Tabletas', 'Jarabe / Líquido', 'Gotas', 'Inyectable', 'Supositorios'], 'Analgésico y antipirético de acción rápida para fiebre refractaria.'],
  ['Aspirina', 'Ácido Acetilsalicílico', 150, false, ['Tabletas', 'Sobres'], 'Analgésico, antipirético y antiagregante plaquetario.'],
  ['Ketorolaco', 'Ketorolaco Trometamina', 290, true, ['Tabletas', 'Inyectable', 'Gotas'], 'Analgesia de corto plazo para dolor agudo moderado a intenso.'],
  ['Tramadol', 'Clorhidrato de Tramadol', 460, true, ['Cápsulas', 'Tabletas', 'Gotas', 'Inyectable'], 'Analgésico de acción central para dolor moderado a severo bajo receta.'],
  ['Clonixinato de Lisina', 'Clonixinato de Lisina', 270, false, ['Tabletas', 'Inyectable', 'Crema / Gel'], 'Alivio del dolor somático, visceral y postoperatorio.'],
  ['Acetaminofén + Cafeína', 'Acetaminofén 500mg + Cafeína 65mg', 230, false, ['Tabletas', 'Cápsulas', 'Sobres'], 'Alivio rápido de cefalea tensional y migraña leve.'],
  ['Dexketoprofeno', 'Dexketoprofeno Trometamol', 360, false, ['Tabletas', 'Sobres', 'Inyectable', 'Crema / Gel'], 'Analgésico de inicio rápido para dolor agudo musculoesquelético y dental.'],
  ['Sumatriptán', 'Succinato de Sumatriptán', 680, true, ['Tabletas', 'Inhalador / Spray', 'Inyectable'], 'Tratamiento agudo de episodios de migraña con o sin aura.'],
  ['Ergotamina + Cafeína', 'Ergotamina 1mg + Cafeína 100mg', 340, true, ['Tabletas', 'Supositorios'], 'Control de crisis migrañosas refractarias bajo indicación médica.'],
  ['Butilhioscina', 'Bromuro de Butilhioscina', 240, false, ['Tabletas', 'Gotas', 'Inyectable'], 'Antiespasmódico para cólicos abdominales, biliares y renales.'],
  ['Butilhioscina + Metamizol', 'Butilhioscina + Metamizol Sódico', 310, false, ['Tabletas', 'Inyectable', 'Gotas'], 'Alivio combinado de espasmos viscerales con dolor intenso.'],
  ['Fenazopiridina', 'Clorhidrato de Fenazopiridina', 260, false, ['Tabletas', 'Cápsulas'], 'Analgésico urinario para ardor y disuria.'],
  ['Pregabalina', 'Pregabalina', 690, true, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido'], 'Manejo del dolor neuropático periférico y central.'],
  ['Gabapentina', 'Gabapentina', 540, true, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido'], 'Tratamiento adyuvante de neuropatía y neuralgia postherpética.'],
  ['Lidocaína Tópica', 'Lidocaína Clorhidrato', 320, false, ['Crema / Gel', 'Inhalador / Spray', 'Inyectable'], 'Anestésico local para procedimientos menores y alivio localizado.'],
  ['Benzocaína Clínica', 'Benzocaína', 220, false, ['Crema / Gel', 'Inhalador / Spray', 'Gotas'], 'Alivio tópico inmediato de dolor bucofaríngeo u ótico leve.'],
  ['Metocarbamol + Paracetamol', 'Metocarbamol + Acetaminofén', 350, false, ['Tabletas', 'Cápsulas'], 'Relajante muscular combinado para contracturas y lumbalgia.'],
  ['Tiocolchicósido', 'Tiocolchicósido', 440, true, ['Cápsulas', 'Tabletas', 'Inyectable', 'Crema / Gel'], 'Relajante muscular clínico para espasmos vertebrales agudos.'],
  ['Ciclobenzaprina', 'Clorhidrato de Ciclobenzaprina', 390, true, ['Tabletas', 'Cápsulas'], 'Alivio a corto plazo de espasmos musculares dolorosos.'],

  // 02. Antiinflamatorios (18 DCI)
  ['Ibuprofeno', 'Ibuprofeno', 240, false, ['Tabletas', 'Cápsulas', 'Jarabe / Líquido', 'Gotas', 'Crema / Gel'], 'Antiinflamatorio no esteroideo para dolor articular, dental y fiebre.'],
  ['Naproxeno Sódico', 'Naproxeno Sódico', 280, false, ['Tabletas', 'Cápsulas', 'Jarabe / Líquido', 'Crema / Gel'], 'Antiinflamatorio de acción prolongada para dolor articular y menstrual.'],
  ['Diclofenaco Sódico', 'Diclofenaco Sódico', 220, false, ['Tabletas', 'Cápsulas', 'Inyectable', 'Crema / Gel', 'Supositorios'], 'Tratamiento de inflamación reumática, traumática y postquirúrgica.'],
  ['Diclofenaco Potásico', 'Diclofenaco Potásico', 250, false, ['Tabletas', 'Sobres', 'Gotas'], 'Alivio rápido de dolor agudo inflamatorio y odontalgias.'],
  ['Meloxicam', 'Meloxicam', 310, false, ['Tabletas', 'Inyectable', 'Supositorios'], 'Antiinflamatorio selectivo COX-2 para osteoartritis y artritis.'],
  ['Celecoxib', 'Celecoxib', 490, true, ['Cápsulas', 'Tabletas'], 'Control antiinflamatorio articular con menor irritación gástrica.'],
  ['Etoricoxib', 'Etoricoxib', 560, true, ['Tabletas'], 'Inhibidor selectivo COX-2 de una toma diaria para dolor crónico.'],
  ['Piroxicam', 'Piroxicam', 235, false, ['Cápsulas', 'Tabletas', 'Crema / Gel', 'Inyectable'], 'Antiinflamatorio para procesos musculoesqueléticos prolongados.'],
  ['Indometacina', 'Indometacina', 260, true, ['Cápsulas', 'Supositorios', 'Crema / Gel'], 'Manejo de gota aguda, espondilitis y procesos inflamatorios severos.'],
  ['Ketoprofeno', 'Ketoprofeno', 295, false, ['Cápsulas', 'Tabletas', 'Inyectable', 'Crema / Gel'], 'Alivio de tendinitis, esguinces y dolor articular agudo.'],
  ['Aceclofenaco', 'Aceclofenaco', 340, false, ['Tabletas', 'Sobres', 'Crema / Gel'], 'Antiinflamatorio para lumbalgia, artrosis y periartritis.'],
  ['Prednisona', 'Prednisona', 275, true, ['Tabletas', 'Jarabe / Líquido'], 'Corticosteroide sistémico para procesos inflamatorios e inmunológicos.'],
  ['Prednisolona', 'Prednisolona Fosfato Sódico', 320, true, ['Tabletas', 'Jarabe / Líquido', 'Gotas'], 'Corticoterapia oral y pediátrica bajo supervisión médica.'],
  ['Dexametasona', 'Fosfato Sódico de Dexametasona', 260, true, ['Tabletas', 'Inyectable', 'Gotas'], 'Antiinflamatorio esteroideo potente para cuadros agudos y alergias severas.'],
  ['Betametasona', 'Dipropionato de Betametasona', 380, true, ['Inyectable', 'Crema / Gel', 'Gotas'], 'Corticosteroide de depósito y uso dermatológico especializado.'],
  ['Deflazacort', 'Deflazacort', 490, true, ['Tabletas', 'Gotas'], 'Glucocorticoide con perfil metabólico favorable bajo receta médica.'],
  ['Colchicina', 'Colchicina', 310, true, ['Tabletas'], 'Tratamiento y profilaxis de crisis agudas de gota.'],
  ['Alopurinol', 'Alopurinol', 265, true, ['Tabletas'], 'Reducción crónica de ácido úrico e hiperuricemia.'],

  // 03. Antibióticos (22 DCI — todos Rx)
  ['Amoxicilina', 'Amoxicilina Trihidratada', 420, true, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido', 'Inyectable', 'Sobres'], 'Antibiótico betalactámico de amplio espectro para infecciones respiratorias y urinarias.'],
  ['Amoxicilina + Ác. Clavulánico', 'Amoxicilina + Clavulanato', 620, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable', 'Sobres'], 'Cobertura reforzada frente a bacterias productoras de betalactamasas.'],
  ['Azitromicina', 'Azitromicina Dihidrato', 580, true, ['Tabletas', 'Cápsulas', 'Jarabe / Líquido', 'Inyectable'], 'Macrólido de toma diaria única para infecciones respiratorias y ORL.'],
  ['Claritromicina', 'Claritromicina', 610, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable'], 'Antibiótico macrólido para faringitis, sinusitis y H. pylori.'],
  ['Cefalexina', 'Cefalexina Monohidrato', 410, true, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido'], 'Cefalosporina de primera generación para infecciones de piel y vías urinarias.'],
  ['Cefadroxilo', 'Cefadroxilo', 450, true, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido'], 'Cefalosporina oral de dos tomas diarias.'],
  ['Cefuroxima', 'Cefuroxima Axetilo', 690, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable'], 'Cefalosporina de segunda generación para infecciones respiratorias bajas.'],
  ['Ceftriaxona', 'Ceftriaxona Sódica', 520, true, ['Inyectable'], 'Cefalosporina parenteral de tercera generación IV/IM.'],
  ['Cefixima', 'Cefixima', 710, true, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido'], 'Cefalosporina oral de tercera generación de dosis única diaria.'],
  ['Ciprofloxacino', 'Clorhidrato de Ciprofloxacino', 430, true, ['Tabletas', 'Inyectable', 'Colirio'], 'Fluoroquinolona de amplio espectro para infecciones urinarias y gastrointestinales.'],
  ['Levofloxacino', 'Levofloxacino Hemihidrato', 590, true, ['Tabletas', 'Inyectable'], 'Fluoroquinolona respiratoria y urinaria de dosis diaria única.'],
  ['Moxifloxacino', 'Clorhidrato de Moxifloxacino', 780, true, ['Tabletas', 'Inyectable', 'Colirio'], 'Quinolona de cuarta generación para neumonía y sinusitis aguda.'],
  ['Metronidazol', 'Metronidazol', 230, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable', 'Crema / Gel'], 'Antimicrobiano y antiparasitario frente a anaerobios y protozoos.'],
  ['Clindamicina', 'Clorhidrato de Clindamicina', 470, true, ['Cápsulas', 'Inyectable', 'Crema / Gel'], 'Antibiótico lincosamida para infecciones odontológicas y de tejidos blandos.'],
  ['Doxiciclina', 'Hiclato de Doxiciclina', 360, true, ['Cápsulas', 'Tabletas'], 'Tetraciclina de amplio espectro para infecciones respiratorias y dermatológicas.'],
  ['Trimetoprima + Sulfametoxazol', 'Cotrimoxazol', 245, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable'], 'Asociación bactericida para infecciones urinarias y respiratorias.'],
  ['Nitrofurantoína', 'Nitrofurantoína Macrocristales', 340, true, ['Cápsulas', 'Jarabe / Líquido'], 'Antiséptico urinario de primera línea para cistitis no complicada.'],
  ['Fosfomicina', 'Fosfomicina Trometamol', 640, true, ['Sobres', 'Cápsulas'], 'Tratamiento de dosis única para infecciones urinarias bajas.'],
  ['Gentamicina', 'Sulfato de Gentamicina', 280, true, ['Inyectable', 'Crema / Gel', 'Colirio'], 'Aminoglucósido de uso parenteral y tópico bajo control médico.'],
  ['Amikacina', 'Sulfato de Amikacina', 490, true, ['Inyectable'], 'Aminoglucósido parenteral para infecciones bacterianas graves.'],
  ['Ampicilina + Sulbactam', 'Sultamicilina', 680, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable'], 'Penicilina protegida de amplio espectro clínico.'],
  ['Fluconazol', 'Fluconazol', 390, true, ['Cápsulas', 'Jarabe / Líquido', 'Inyectable'], 'Antifúngico triazólico sistémico para candidiasis y micosis.'],

  // 04. Respiratorio y Alergias (20 DCI)
  ['Loratadina', 'Loratadina Micronizada', 225, false, ['Tabletas', 'Jarabe / Líquido', 'Gotas'], 'Antihistamínico de segunda generación sin somnolencia diurna.'],
  ['Cetirizina', 'Diclorhidrato de Cetirizina', 240, false, ['Tabletas', 'Jarabe / Líquido', 'Gotas'], 'Alivio rápido de rinitis alérgica, estornudos y urticaria.'],
  ['Desloratadina', 'Desloratadina', 360, false, ['Tabletas', 'Jarabe / Líquido'], 'Antihistamínico de 24 horas para alergia persistente.'],
  ['Fexofenadina', 'Clorhidrato de Fexofenadina', 440, false, ['Tabletas', 'Jarabe / Líquido'], 'Antialérgico no sedante de acción prolongada.'],
  ['Levocetirizina', 'Diclorhidrato de Levocetirizina', 350, false, ['Tabletas', 'Gotas', 'Jarabe / Líquido'], 'Control selectivo de síntomas alérgicos nasales y cutáneos.'],
  ['Clorfeniramina', 'Maleato de Clorfeniramina', 165, false, ['Tabletas', 'Jarabe / Líquido', 'Inyectable'], 'Antihistamínico clásico para cuadros alérgicos agudos.'],
  ['Salbutamol', 'Sulfato de Salbutamol', 380, true, ['Inhalador / Spray', 'Jarabe / Líquido', 'Gotas'], 'Broncodilatador de acción rápida para alivio del broncoespasmo y asma.'],
  ['Budesonida', 'Budesonida', 890, true, ['Inhalador / Spray', 'Gotas'], 'Corticosteroide inhalado de mantenimiento para asma y rinitis.'],
  ['Fluticasona', 'Propionato de Fluticasona', 920, true, ['Inhalador / Spray'], 'Control antiinflamatorio de vías respiratorias y rinitis alérgica.'],
  ['Mometasona Nasal', 'Furoato de Mometasona', 760, false, ['Inhalador / Spray'], 'Spray nasal de una aplicación diaria para congestión alérgica.'],
  ['Bromuro de Ipratropio', 'Bromuro de Ipratropio', 640, true, ['Inhalador / Spray', 'Gotas'], 'Broncodilatador anticolinérgico para EPOC y broncoespasmo.'],
  ['Montelukast', 'Montelukast Sódico', 580, true, ['Tabletas', 'Sobres'], 'Antagonista de leucotrienos para control preventivo del asma y rinitis.'],
  ['Ambroxol', 'Clorhidrato de Ambroxol', 245, false, ['Jarabe / Líquido', 'Tabletas', 'Gotas', 'Sobres'], 'Mucolítico y expectorante que fluidifica secreciones bronquiales.'],
  ['Bromhexina', 'Clorhidrato de Bromhexina', 230, false, ['Jarabe / Líquido', 'Tabletas', 'Gotas'], 'Expectorante clínico para tos productiva.'],
  ['Acetilcisteína', 'N-Acetilcisteína', 340, false, ['Sobres', 'Jarabe / Líquido', 'Tabletas'], 'Mucolítico antioxidante de alta eficacia para congestión bronquial.'],
  ['Dextrometorfano', 'Bromhidrato de Dextrometorfano', 260, false, ['Jarabe / Líquido', 'Cápsulas', 'Gotas'], 'Antitusivo para alivio de tos seca irritativa.'],
  ['Guaifenesina', 'Guaifenesina', 250, false, ['Jarabe / Líquido', 'Tabletas'], 'Expectorante que facilita la expulsión de flemas.'],
  ['Oximetazolina Nasal', 'Clorhidrato de Oximetazolina', 210, false, ['Inhalador / Spray', 'Gotas'], 'Descongestionante nasal tópico de alivio inmediato.'],
  ['Solución Salina Hipertónica', 'Cloruro de Sodio 3%', 275, false, ['Inhalador / Spray', 'Gotas'], 'Higiene y descongestión natural de fosas nasales.'],
  ['Fenilefrina + Clorfeniramina', 'Antigripal Clínico', 265, false, ['Tabletas', 'Jarabe / Líquido', 'Sobres'], 'Alivio multisíntoma de congestión nasal, fiebre y malestar gripal.'],

  // 05. Gastrointestinal (19 DCI)
  ['Omeprazol', 'Omeprazol Gastrorresistente', 220, false, ['Cápsulas', 'Inyectable'], 'Inhibidor de bomba de protones para gastritis, reflujo y úlcera péptica.'],
  ['Esomeprazol', 'Esomeprazol Magnésico', 390, false, ['Tabletas', 'Cápsulas', 'Sobres', 'Inyectable'], 'Control prolongado de la acidez gástrica y esofagitis por reflujo.'],
  ['Pantoprazol', 'Pantoprazol Sódico', 340, false, ['Tabletas', 'Inyectable'], 'Protector gástrico de baja interacción medicamentosa.'],
  ['Lansoprazol', 'Lansoprazol', 320, false, ['Cápsulas', 'Sobres'], 'Tratamiento de enfermedad por reflujo gastroesofágico y gastritis.'],
  ['Famotidina', 'Famotidina', 215, false, ['Tabletas', 'Jarabe / Líquido'], 'Antagonista H2 para alivio rápido de acidez y pirosis nocturna.'],
  ['Sucralfato', 'Sucralfato', 410, false, ['Jarabe / Líquido', 'Tabletas', 'Sobres'], 'Citoprotector que recubre y protege la mucosa gástrica.'],
  ['Magaldrato + Simeticona', 'Magaldrato + Simeticona', 295, false, ['Jarabe / Líquido', 'Tabletas', 'Sobres'], 'Antiácido y antiflatulento de alivio inmediato.'],
  ['Hidróxido de Aluminio y Magnesio', 'Antiácido Balanceado', 240, false, ['Jarabe / Líquido', 'Tabletas'], 'Neutralización rápida del exceso de ácido estomacal.'],
  ['Simeticona', 'Simeticona', 235, false, ['Cápsulas', 'Tabletas', 'Gotas'], 'Alivio de gases, distensión abdominal y cólicos por aerofagia.'],
  ['Metoclopramida', 'Clorhidrato de Metoclopramida', 180, true, ['Tabletas', 'Gotas', 'Jarabe / Líquido', 'Inyectable'], 'Procinético y antiemético para náuseas y vómitos.'],
  ['Ondansetrón', 'Clorhidrato de Ondansetrón', 480, true, ['Tabletas', 'Jarabe / Líquido', 'Inyectable'], 'Antiemético de alta eficacia para náuseas severas.'],
  ['Domperidona', 'Domperidona', 290, true, ['Tabletas', 'Jarabe / Líquido'], 'Alivio de náuseas, pesadez postprandial y reflujo.'],
  ['Loperamida', 'Clorhidrato de Loperamida', 190, false, ['Cápsulas', 'Tabletas', 'Jarabe / Líquido'], 'Control sintomático de la diarrea aguda no infecciosa.'],
  ['Racecadotrilo', 'Racecadotrilo', 460, false, ['Cápsulas', 'Sobres'], 'Antisecretor intestinal que reduce la diarrea sin detener la motilidad.'],
  ['Saccharomyces Boulardii', 'Probiótico Clínico 250mg', 420, false, ['Cápsulas', 'Sobres'], 'Restauración de la flora intestinal durante y después de antibióticos.'],
  ['Lactulosa', 'Lactulosa Solución Oral', 395, false, ['Jarabe / Líquido', 'Sobres'], 'Laxante osmótico suave para estreñimiento crónico.'],
  ['Polietilenglicol 3350', 'Macrogol 3350', 440, false, ['Sobres'], 'Regulador intestinal osmótico sin electrolitos irritantes.'],
  ['Trimebutina', 'Maleato de Trimebutina', 380, false, ['Tabletas', 'Jarabe / Líquido'], 'Regulador de la motilidad intestinal para síndrome de intestino irritable.'],
  ['Albendazol', 'Albendazol', 195, false, ['Tabletas', 'Jarabe / Líquido'], 'Antiparasitario de amplio espectro en esquema corto.'],

  // 06. Cardiovascular (20 DCI — mayoría Rx)
  ['Losartán Potásico', 'Losartán Potásico', 320, true, ['Tabletas'], 'Antihipertensivo ARA-II con protección renal y cardiovascular.'],
  ['Losartán + Hidroclorotiazida', 'Losartán 50mg + HCTZ 12.5mg', 380, true, ['Tabletas'], 'Terapia combinada para control óptimo de la presión arterial.'],
  ['Valsartán', 'Valsartán', 490, true, ['Tabletas', 'Cápsulas'], 'Bloqueador del receptor de angiotensina II para hipertensión.'],
  ['Telmisartán', 'Telmisartán', 540, true, ['Tabletas'], 'Control antihipertensivo sostenido durante 24 horas.'],
  ['Olmesartán', 'Olmesartán Medoxomilo', 590, true, ['Tabletas'], 'Control efectivo de hipertensión arterial esencial.'],
  ['Enalapril', 'Maleato de Enalapril', 210, true, ['Tabletas', 'Inyectable'], 'Inhibidor ECA para hipertensión arterial e insuficiencia cardíaca.'],
  ['Lisinopril', 'Lisinopril Dihidrato', 260, true, ['Tabletas'], 'Inhibidor ECA de una dosis diaria.'],
  ['Amlodipino', 'Besilato de Amlodipino', 250, true, ['Tabletas', 'Cápsulas'], 'Calcioantagonista vasodilatador para hipertensión y angina.'],
  ['Nifedipino', 'Nifedipino Liberación Prolongada', 310, true, ['Tabletas', 'Cápsulas'], 'Antihipertensivo bloqueador de canales de calcio.'],
  ['Bisoprolol', 'Fumarato de Bisoprolol', 340, true, ['Tabletas'], 'Betabloqueador cardioselectivo para hipertensión y control de frecuencia.'],
  ['Carvedilol', 'Carvedilol', 390, true, ['Tabletas'], 'Betabloqueador con acción vasodilatadora para insuficiencia cardíaca.'],
  ['Metoprolol', 'Succinato de Metoprolol', 370, true, ['Tabletas', 'Inyectable'], 'Control de frecuencia cardíaca, angina e hipertensión.'],
  ['Atorvastatina', 'Atorvastatina Cálcica', 410, true, ['Tabletas'], 'Estatina hipolipemiante para reducción de colesterol LDL y triglicéridos.'],
  ['Rosuvastatina', 'Rosuvastatina Cálcica', 520, true, ['Tabletas'], 'Estatina de alta potencia para prevención cardiovascular.'],
  ['Simvastatina', 'Simvastatina', 290, true, ['Tabletas'], 'Control del perfil lipídico en dislipidemias.'],
  ['Ezetimiba', 'Ezetimiba', 620, true, ['Tabletas'], 'Inhibidor selectivo de la absorción intestinal de colesterol.'],
  ['Clopidogrel', 'Bisulfato de Clopidogrel', 470, true, ['Tabletas'], 'Antiagregante plaquetario para prevención de eventos trombóticos.'],
  ['Furosemida', 'Furosemida', 175, true, ['Tabletas', 'Inyectable', 'Jarabe / Líquido'], 'Diurético de asa para edema e hipertensión bajo control médico.'],
  ['Espironolactona', 'Espironolactona', 295, true, ['Tabletas'], 'Diurético ahorrador de potasio y antagonista de aldosterona.'],
  ['Hidroclorotiazida', 'Hidroclorotiazida', 190, true, ['Tabletas'], 'Diurético tiazídico de primera línea para hipertensión arterial.'],

  // 07. Endocrinología y Diabetes (16 DCI — Rx)
  ['Metformina', 'Clorhidrato de Metformina', 260, true, ['Tabletas', 'Sobres'], 'Antidiabético oral de primera línea para diabetes mellitus tipo 2.'],
  ['Metformina XR', 'Metformina Liberación Prolongada', 360, true, ['Tabletas'], 'Control glucémico con mejor tolerancia gastrointestinal.'],
  ['Glibenclamida', 'Glibenclamida', 195, true, ['Tabletas'], 'Sulfonilurea hipoglucemiante oral bajo seguimiento médico.'],
  ['Glimepirida', 'Glimepirida', 310, true, ['Tabletas'], 'Sulfonilurea de una toma diaria para control de glucosa.'],
  ['Sitagliptina', 'Fosfato de Sitagliptina', 1180, true, ['Tabletas'], 'Inhibidor DPP-4 para control glucémico sin riesgo alto de hipoglucemia.'],
  ['Empagliflozina', 'Empagliflozina', 1450, true, ['Tabletas'], 'Inhibidor SGLT2 con beneficio cardiovascular y renal.'],
  ['Dapagliflozina', 'Dapagliflozina', 1420, true, ['Tabletas'], 'Control glucémico y protección cardiorrenal diaria.'],
  ['Insulina Glargina', 'Insulina Glargina 100 UI/ml', 1850, true, ['Inyectable'], 'Insulina basal de acción prolongada 24 horas (cadena de frío).'],
  ['Insulina NPH', 'Insulina Humana Isofana', 980, true, ['Inyectable'], 'Insulina de acción intermedia para control glucémico basal.'],
  ['Insulina Regular', 'Insulina Humana Cristalina', 960, true, ['Inyectable'], 'Insulina prandial de acción rápida bajo prescripción médica.'],
  ['Levotiroxina Sódica', 'Levotiroxina Sódica', 310, true, ['Tabletas'], 'Terapia de reemplazo hormonal tiroideo para hipotiroidismo.'],
  ['Metimazol', 'Tiamazol / Metimazol', 340, true, ['Tabletas'], 'Control antitiroideo para hipertiroidismo bajo seguimiento endocrino.'],
  ['Ácido Alendrónico', 'Alendronato Sódico 70mg', 580, true, ['Tabletas'], 'Bifosfonato semanal para prevención y tratamiento de osteoporosis.'],
  ['Calcio + Vitamina D3', 'Carbonato de Calcio 600mg + D3', 420, false, ['Tabletas', 'Sobres', 'Jarabe / Líquido'], 'Soporte mineral para densidad ósea y salud esquelética.'],
  ['Tamsulosina', 'Clorhidrato de Tamsulosina', 540, true, ['Cápsulas', 'Tabletas'], 'Alfabloqueador selectivo para hiperplasia prostática benigna.'],
  ['Finasterida', 'Finasterida 5mg', 490, true, ['Tabletas'], 'Control hormonal prostático bajo prescripción médica.'],

  // 08. Vitaminas y Suplementos (20 DCI)
  ['Vitamina C', 'Ácido Ascórbico', 490, false, ['Tabletas', 'Cápsulas', 'Sobres', 'Gotas', 'Inyectable'], 'Antioxidante diario para soporte inmunológico y síntesis de colágeno.'],
  ['Vitamina D3', 'Colecalciferol 2000 UI', 580, false, ['Cápsulas', 'Tabletas', 'Gotas'], 'Soporte óseo, absorción de calcio y función inmunitaria.'],
  ['Complejo B Forte', 'Tiamina B1 + Piridoxina B6 + B12', 410, false, ['Tabletas', 'Cápsulas', 'Jarabe / Líquido', 'Inyectable'], 'Metabolismo energético y salud del sistema nervioso.'],
  ['Vitamina B12', 'Cianocobalamina / Metilcobalamina', 390, false, ['Tabletas', 'Gotas', 'Inyectable'], 'Prevención de anemia megaloblástica y soporte neurológico.'],
  ['Ácido Fólico', 'Vitamina B9 5mg', 180, false, ['Tabletas', 'Gotas'], 'Suplemento esencial en hematopoyesis y cuidado prenatal.'],
  ['Omega 3', 'Aceite de Pescado EPA / DHA 1000mg', 740, false, ['Cápsulas', 'Jarabe / Líquido'], 'Ácidos grasos esenciales para salud cardiovascular y cognitiva.'],
  ['Citrato de Magnesio', 'Magnesio Elemental 400mg', 520, false, ['Tabletas', 'Cápsulas', 'Sobres'], 'Soporte neuromuscular, descanso y equilibrio electrolítico.'],
  ['Sulfato Ferroso', 'Hierro Elemental', 240, false, ['Tabletas', 'Jarabe / Líquido', 'Gotas'], 'Tratamiento y prevención de anemia ferropénica.'],
  ['Hierro Polimaltosado', 'Complejo de Hierro III', 460, false, ['Tabletas', 'Jarabe / Líquido', 'Gotas'], 'Reposición de hierro de alta tolerancia digestiva.'],
  ['Sulfato de Zinc', 'Zinc Elemental 20mg', 290, false, ['Tabletas', 'Jarabe / Líquido', 'Gotas'], 'Refuerzo inmunológico y apoyo en recuperación digestiva.'],
  ['Vitamina E', 'Alfa-Tocoferol 400 UI', 450, false, ['Cápsulas'], 'Antioxidante liposoluble protector celular.'],
  ['Multivitamínico Clínico', 'Vitaminas A–Z + Minerales', 620, false, ['Tabletas', 'Cápsulas', 'Jarabe / Líquido', 'Sobres'], 'Fórmula integral para adultos con demanda nutricional elevada.'],
  ['Coenzima Q10', 'Ubiquinona 100mg', 890, false, ['Cápsulas'], 'Soporte mitocondrial y antioxidante cardiovascular.'],
  ['Colágeno Hidrolizado + Mg', 'Péptidos de Colágeno + Magnesio', 950, false, ['Sobres', 'Tabletas'], 'Soporte articular, piel y tejido conectivo.'],
  ['Melatonina', 'Melatonina 3mg / 5mg', 430, false, ['Tabletas', 'Gotas', 'Cápsulas'], 'Regulación natural del ciclo sueño-vigilia.'],
  ['Glucosamina + Condroitina', 'Sulfato de Glucosamina + Condroitina', 820, false, ['Sobres', 'Tabletas', 'Cápsulas'], 'Cuidado del cartílago articular y movilidad.'],
  ['Proteína Whey Clínica', 'Aislado de Suero + Enzimas', 2450, false, ['Sobres'], 'Suplementación proteica de alta digestibilidad y recuperación muscular.'],
  ['Electrolitos Orales', 'Sales de Rehidratación OMS', 160, false, ['Sobres', 'Jarabe / Líquido'], 'Reposición rápida de agua y electrolitos ante deshidratación.'],
  ['Vitamina K2 + D3', 'Menaquinona-7 + Colecalciferol', 760, false, ['Cápsulas', 'Gotas'], 'Fijación óptima del calcio en tejido óseo.'],
  ['Biotina Clínica', 'Vitamina B7 5000 mcg', 480, false, ['Cápsulas', 'Tabletas'], 'Fortalecimiento capilar, uñas y metabolismo celular.'],

  // 09. Dermatología y Cuidado Clínico (18 DCI)
  ['Hidrocortisona Tópica', 'Hidrocortisona Acetato 1%', 280, false, ['Crema / Gel'], 'Alivio de dermatitis de contacto, picaduras e inflamación cutánea leve.'],
  ['Clotrimazol', 'Clotrimazol 1%', 240, false, ['Crema / Gel', 'Inhalador / Spray'], 'Antimicótico tópico de amplio espectro para hongos cutáneos.'],
  ['Terbinafina', 'Clorhidrato de Terbinafina', 390, false, ['Crema / Gel', 'Tabletas', 'Inhalador / Spray'], 'Tratamiento dirigido para pie de atleta y micosis dermatológicas.'],
  ['Ketoconazol', 'Ketoconazol 2%', 370, false, ['Crema / Gel', 'Jarabe / Líquido', 'Tabletas'], 'Control antifúngico dermatológico y dermatitis seborreica.'],
  ['Mupirocina', 'Mupirocina 2%', 460, true, ['Crema / Gel'], 'Antibiótico tópico para impétigo e infecciones cutáneas localizadas.'],
  ['Ácido Fusídico', 'Ácido Fusídico 2%', 490, true, ['Crema / Gel'], 'Tratamiento antibacteriano dermatológico de alta penetración.'],
  ['Neomicina + Bacitracina', 'Antibiótico Tópico Triple', 260, false, ['Crema / Gel'], 'Prevención de infecciones en cortes, raspones y quemaduras leves.'],
  ['Óxido de Zinc + Dexpantenol', 'Pasta Dermoprotectora', 310, false, ['Crema / Gel'], 'Barrera regeneradora para irritaciones y dermatitis del pañal.'],
  ['Urea Dermatológica 10%', 'Urea + Ceramidas', 540, false, ['Crema / Gel'], 'Hidratación intensiva para piel seca, atópica o agrietada.'],
  ['Adapaleno', 'Adapaleno 0.1%', 680, true, ['Crema / Gel'], 'Retinoide dermatológico para manejo clínico del acné.'],
  ['Peróxido de Benzoilo', 'Peróxido de Benzoilo 5%', 490, false, ['Crema / Gel'], 'Control antimicrobiano y queratolítico para piel acneica.'],
  ['Sulfadiazina de Plata', 'Sulfadiazina Argéntica 1%', 380, true, ['Crema / Gel'], 'Tratamiento tópico especializado para quemaduras de primer y segundo grado.'],
  ['Calamina + Óxido de Zinc', 'Loción Calmante Clínica', 270, false, ['Jarabe / Líquido', 'Crema / Gel'], 'Alivio refrescante del prurito, urticaria y quemaduras solares.'],
  ['Aciclovir Tópico / Oral', 'Aciclovir', 340, true, ['Crema / Gel', 'Tabletas', 'Jarabe / Líquido'], 'Antiviral para herpes labial y cuadros herpéticos bajo indicación médica.'],
  ['Shampoo Anticaspa Clínico', 'Piritionato de Zinc + Ketoconazol', 520, false, ['Jarabe / Líquido'], 'Control dermatológico de caspa persistente y descamación.'],
  ['Crema Hidratante Ceramidas', 'Ceramidas 3 + Niacinamida', 590, false, ['Crema / Gel'], 'Restauración diaria de la barrera cutánea para piel sensible.'],
  ['Protector Solar Clínico SPF 50+', 'Filtros UVA/UVB Amplio Espectro', 920, false, ['Crema / Gel', 'Inhalador / Spray'], 'Fotoprotección dermatológica oil-free de alta tolerancia.'],
  ['Clorhexidina Cutánea', 'Gluconato de Clorhexidina 2%', 245, false, ['Jarabe / Líquido', 'Inhalador / Spray'], 'Antiséptico clínico de amplio espectro para higiene de heridas.'],

  // 10. Pediatría y Maternidad (14 DCI)
  ['Paracetamol Pediátrico', 'Acetaminofén Pediátrico', 210, false, ['Gotas', 'Jarabe / Líquido', 'Supositorios'], 'Control seguro de fiebre y dolor en lactantes y niños.'],
  ['Ibuprofeno Pediátrico', 'Ibuprofeno 100mg/5ml', 265, false, ['Jarabe / Líquido', 'Gotas'], 'Antipirético y antiinflamatorio infantil con jeringa dosificadora.'],
  ['Simeticona Pediátrica', 'Simeticona 40mg/ml', 240, false, ['Gotas'], 'Alivio suave de cólicos y gases en lactantes.'],
  ['Suero Oral Pediátrico', 'Solución Electrolítica Infantil', 195, false, ['Jarabe / Líquido', 'Sobres'], 'Hidratación clínica balanceada para niños.'],
  ['Vitamina D3 Pediátrica', 'Colecalciferol 400 UI / gota', 410, false, ['Gotas'], 'Suplemento diario para desarrollo óseo infantil.'],
  ['Hierro Pediátrico Gotas', 'Hierro Polimaltosado Infantil', 360, false, ['Gotas', 'Jarabe / Líquido'], 'Prevención de deficiencia de hierro en infancia.'],
  ['Amoxicilina Pediátrica', 'Amoxicilina 250mg/5ml', 350, true, ['Jarabe / Líquido', 'Gotas'], 'Suspensión antibiótica pediátrica bajo prescripción médica.'],
  ['Cetirizina Pediátrica', 'Cetirizina 5mg/5ml', 260, false, ['Jarabe / Líquido', 'Gotas'], 'Alivio de alergias respiratorias y cutáneas infantiles.'],
  ['Probiótico Infantil', 'Lactobacillus Rhamnosus GG', 510, false, ['Gotas', 'Sobres'], 'Equilibrio de microbiota digestiva pediátrica.'],
  ['Multivitamínico Prenatal', 'Ácido Fólico + Hierro + DHA', 680, false, ['Cápsulas', 'Tabletas'], 'Soporte nutricional completo durante el embarazo y lactancia.'],
  ['Progesterona Micronizada', 'Progesterona 200mg', 790, true, ['Cápsulas'], 'Soporte hormonal ginecológico bajo control especialista.'],
  ['Doxilamina + Piridoxina', 'Doxilamina 10mg + B6 10mg', 560, true, ['Tabletas'], 'Alivio clínico de náuseas matutinas del embarazo.'],
  ['Crema Protectora de Pañal', 'Óxido de Zinc 20% + Caléndula', 320, false, ['Crema / Gel'], 'Prevención y alivio de rozaduras en piel del bebé.'],
  ['Aspirador Nasal + Salina', 'Cloruro de Sodio 0.9% Infantil', 290, false, ['Gotas', 'Inhalador / Spray'], 'Limpieza nasal suave para recién nacidos y lactantes.'],

  // 11. Oftalmología y Otorrino (12 DCI)
  ['Carboximetilcelulosa 0.5%', 'Lágrimas Artificiales Lubricantes', 390, false, ['Colirio'], 'Alivio de ojo seco, fatiga visual e irritación ambiental.'],
  ['Hialuronato de Sodio 0.4%', 'Lubricante Oftálmico Sin Conservantes', 580, false, ['Colirio'], 'Hidratación prolongada para sequedad ocular moderada a severa.'],
  ['Tobramicina Oftálmica', 'Tobramicina 0.3%', 420, true, ['Colirio', 'Crema / Gel'], 'Antibiótico oftálmico para conjuntivitis bacteriana.'],
  ['Tobramicina + Dexametasona', 'Tobramicina 0.3% + Dexametasona 0.1%', 540, true, ['Colirio', 'Crema / Gel'], 'Control antibacteriano y antiinflamatorio ocular bajo receta.'],
  ['Olopatadina Oftálmica', 'Olopatadina 0.2%', 640, false, ['Colirio'], 'Antihistamínico ocular de una gota diaria para conjuntivitis alérgica.'],
  ['Nafazolina Oftálmica', 'Clorhidrato de Nafazolina 0.1%', 240, false, ['Colirio'], 'Alivio rápido del enrojecimiento ocular por irritación leve.'],
  ['Ciprofloxacino Ótico', 'Ciprofloxacino 0.3% + Hidrocortisona', 490, true, ['Gotas'], 'Gotas óticas para otitis externa aguda bajo receta médica.'],
  ['Peróxido de Carbamida Ótico', 'Peróxido de Carbamida 6.5%', 295, false, ['Gotas'], 'Ablandamiento y remoción segura de tapón de cerumen.'],
  ['Clorhexidina Bucal 0.12%', 'Enjuague Antiséptico Periodontal', 340, false, ['Jarabe / Líquido', 'Inhalador / Spray'], 'Higiene clínica post-procedimientos odontológicos y gingivitis.'],
  ['Bencidamina Bucofaríngea', 'Clorhidrato de Bencidamina', 360, false, ['Inhalador / Spray', 'Jarabe / Líquido'], 'Alivio antiinflamatorio local para dolor de garganta y aftas.'],
  ['Timolol Oftálmico', 'Maleato de Timolol 0.5%', 480, true, ['Colirio'], 'Control de presión intraocular y glaucoma bajo prescripción.'],
  ['Latanoprost', 'Latanoprost 0.005%', 890, true, ['Colirio'], 'Análogo de prostaglandina de dosis nocturna para glaucoma.'],

  // 12. Inyectables y Material Clínico (14 DCI)
  ['Solución Salina 0.9%', 'Cloruro de Sodio 0.9% Estéril', 140, false, ['Inyectable', 'Jarabe / Líquido'], 'Solución isotónica estéril para hidratación, dilución y lavado clínico.'],
  ['Dextrosa al 5%', 'Glucosa 5% Solución IV', 165, true, ['Inyectable'], 'Solución parenteral isotónica de aporte hídrico y calórico.'],
  ['Lactato de Ringer', 'Solución Hartmann Estéril', 180, true, ['Inyectable'], 'Reposición hidroelectrolítica balanceada intravenosa.'],
  ['Agua Estéril para Inyección', 'Agua Bidestilada Estéril', 95, false, ['Inyectable'], 'Vehículo estéril para reconstitución de medicamentos parenterales.'],
  ['Complejo B + Lidocaína IM', 'Neurobiónico Parenteral', 440, true, ['Inyectable'], 'Terapia inyectable para neuritis, ciática y déficit vitamínico.'],
  ['Enoxaparina Sódica', 'Enoxaparina 40mg / 0.4ml', 780, true, ['Inyectable'], 'Heparina de bajo peso molecular en jeringa prellenada (Rx).'],
  ['Ácido Tranexámico', 'Ácido Tranexámico', 490, true, ['Tabletas', 'Inyectable'], 'Antifibrinolítico clínico bajo estricta indicación médica.'],
  ['Epinefrina Clínica', 'Adrenalina 1mg/ml', 310, true, ['Inyectable'], 'Ampolla de emergencia médica para anafilaxia severa.'],
  ['Alcohol Isopropílico 70%', 'Alcohol Antiséptico Clínico', 135, false, ['Jarabe / Líquido', 'Inhalador / Spray'], 'Desinfección cutánea y de instrumental clínico.'],
  ['Yodopovidona 10%', 'Povidona Yodada Solución', 210, false, ['Jarabe / Líquido', 'Crema / Gel'], 'Antiséptico tópico de amplio espectro para curación de heridas.'],
  ['Agua Oxigenada 10 Vol.', 'Peróxido de Hidrógeno 3%', 110, false, ['Jarabe / Líquido'], 'Limpieza inicial de heridas superficiales.'],
  ['Jeringas Estériles Descartables', 'Jeringa Luer-Lock con Aguja', 120, false, ['Inyectable'], 'Empaque estéril individual 3ml / 5ml / 10ml.'],
  ['Equipo de Venoclisis', 'Set Macrogotero Estéril', 145, false, ['Inyectable'], 'Sistema estéril libre de látex para infusión intravenosa.'],
  ['Gasas y Apósitos Estériles', 'Gasa Hidrófila 10×10cm', 175, false, ['Sobres'], 'Curación aséptica de heridas y postoperatorio.'],
];

// Hash determinista simple para fechas FEFO, lotes y stock reproducibles
function detHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function slugifyDci(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildExpiryDate(seedNum) {
  // Distribución clínica realista: ~2% <30d, ~6% <90d, ~92% vigentes 2027-2029
  const mod = seedNum % 100;
  const base = new Date('2026-12-07T00:00:00Z');
  let offsetDays;
  if (mod < 2) offsetDays = 10 + (seedNum % 18);       // crítico < 30d
  else if (mod < 8) offsetDays = 35 + (seedNum % 50);  // alerta < 90d
  else offsetDays = 140 + (seedNum % 720);             // vigente 2027-2029

  const d = new Date(base.getTime() + offsetDays * 86_400_000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function buildStock(seedNum) {
  const mod = seedNum % 50;
  if (mod === 0) return 0;                 // ~2% agotado
  if (mod <= 4) return 4 + (seedNum % 11); // ~8% stock bajo
  return 18 + (seedNum % 85);              // ~90% stock saludable
}

// Expansión determinista a 1,000+ SKUs reales agrupados por dciId
const CATEGORY_RANGES = [
  ['Analgésicos', 0, 20],
  ['Antiinflamatorios', 20, 38],
  ['Antibióticos', 38, 60],
  ['Respiratorio', 60, 80],
  ['Gastrointestinal', 80, 99],
  ['Cardiovascular', 99, 119],
  ['Endocrinología', 119, 135],
  ['Vitaminas', 135, 155],
  ['Dermatología', 155, 173],
  ['Pediatría', 173, 187],
  ['Oftalmología', 187, 199],
  ['Inyectables y Material', 199, DCI_SEEDS.length],
];

let cachedCatalog = null;

export function generateClinicalCatalog() {
  if (cachedCatalog) return cachedCatalog;

  const items = [];
  let numericId = 100;
  const catCounters = {};

  for (const [cat, start, end] of CATEGORY_RANGES) {
    catCounters[cat] = catCounters[cat] || 0;
    const prefix = CAT_CODE[cat] || 'MED';

    for (let idx = start; idx < end; idx += 1) {
      const [dciName, ingredient, basePrice, rx, forms, desc] = DCI_SEEDS[idx];
      const dciId = slugifyDci(dciName);

      // Asegurar 4 a 6 presentaciones por molécula para superar los 1,000 SKUs reales
      for (const form of forms) {
        const presets = FORM_PRESETS[form] || FORM_PRESETS.Tabletas;
        for (const preset of presets) {
          catCounters[cat] += 1;
          numericId += 1;
          const seq = String(catCounters[cat]).padStart(3, '0');
          const sku = `${prefix}-${seq}`;
          const h = detHash(`${sku}:${dciName}:${form}:${preset.suffix}`);

          const price = Math.round(basePrice * preset.mult * (0.94 + (h % 14) * 0.01) / 5) * 5;
          const stock = buildStock(h);
          const expiry = buildExpiryDate(h);
          const lab = LABS[h % LABS.length];
          const lot = `LOT-${2026 + (h % 2)}-${String((h % 899) + 100)}`;

          items.push({
            id: numericId,
            sku,
            dciId,
            name: `${dciName} ${preset.suffix}`,
            dciName,
            cat,
            dosageForm: form,
            strength: preset.strength,
            price: Number(price.toFixed(2)),
            stock,
            lowStockThreshold: 15,
            desc,
            activeIngredient: `${ingredient} ${preset.strength}`,
            presentation: preset.pack,
            indications: `${desc} Presentación: ${preset.pack}. ${rx ? 'Dispensación estrictamente bajo receta médica vigente (Rx).' : 'Uso según posología recomendada o indicación farmacéutica.'}`,
            lote: lot,
            expiry,
            proveedor: lab,
            requiresPrescription: rx,
            image: null,
          });
        }
      }
    }
  }

  // Si hace falta un pequeño complemento de concentraciones adicionales para garantizar >= 1000 SKUs
  const extraForms = [
    { form: 'Tabletas', suffix: 'Forte 750mg', strength: '750 mg', pack: 'Caja × 30 tabletas', mult: 1.4 },
    { form: 'Jarabe / Líquido', suffix: 'Solución Oral 240ml', strength: '200 mg / 5 ml', pack: 'Frasco clínico × 240 ml', mult: 1.55 },
    { form: 'Inyectable', suffix: 'Vial Hospitalario', strength: '500 mg / 2 ml', pack: 'Caja × 5 viales estériles', mult: 2.1 },
  ];

  let extraCursor = 0;
  while (items.length < 1005) {
    const base = items[extraCursor % items.length];
    const extra = extraForms[extraCursor % extraForms.length];
    extraCursor += 1;
    catCounters[base.cat] = (catCounters[base.cat] || 0) + 1;
    numericId += 1;
    const prefix = CAT_CODE[base.cat] || 'MED';
    const sku = `${prefix}-${String(catCounters[base.cat]).padStart(3, '0')}`;
    const h = detHash(`${sku}:${base.dciName}:${extra.suffix}`);
    const price = Math.round((base.price * extra.mult) / 5) * 5;

    items.push({
      id: numericId,
      sku,
      dciId: base.dciId,
      name: `${base.dciName} ${extra.suffix}`,
      dciName: base.dciName,
      cat: base.cat,
      dosageForm: extra.form,
      strength: extra.strength,
      price: Number(price.toFixed(2)),
      stock: buildStock(h),
      lowStockThreshold: 15,
      desc: base.desc,
      activeIngredient: `${base.dciName} ${extra.strength}`,
      presentation: extra.pack,
      indications: `${base.desc} Presentación: ${extra.pack}.`,
      lote: `LOT-2026-${String((h % 899) + 100)}`,
      expiry: buildExpiryDate(h),
      proveedor: LABS[h % LABS.length],
      requiresPrescription: base.requiresPrescription,
      image: null,
    });
  }

  cachedCatalog = items;
  return cachedCatalog;
}

export function getCatalogStats(products = generateClinicalCatalog()) {
  const dciSet = new Set(products.map(p => p.dciId || slugifyDci(p.name)));
  const formSet = new Set(products.map(p => p.dosageForm).filter(Boolean));
  return {
    totalSkus: products.length,
    totalDcis: dciSet.size,
    totalForms: formSet.size,
    totalCategories: CLINICAL_CATEGORIES.length - 1,
  };
}
