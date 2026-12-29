'use strict';

/**
 * MedFind Reference Catalogue
 * Contains ONLY real reference metadata (areas, categories, 52 medicines).
 * Zero demo users, zero demo pharmacies, zero sample alerts.
 */
const LOCATIONS = [
  { id: 'loc-1', name: 'Downtown / Central Market', lat: 28.6328, lng: 77.2197 },
  { id: 'loc-2', name: 'South District / Green Park', lat: 28.5588, lng: 77.2028 },
  { id: 'loc-3', name: 'West Sector / Rajouri Garden', lat: 28.6492, lng: 77.1226 },
  { id: 'loc-4', name: 'East Enclave / Mayur Vihar', lat: 28.6080, lng: 77.3005 },
  { id: 'loc-5', name: 'North Campus / Model Town', lat: 28.7033, lng: 77.1932 }
];

const CATEGORIES = [
  'All Categories',
  'Pain & Fever',
  'Antibiotics',
  'Acidity & Stomach',
  'Allergy & Respiratory',
  'Diabetes',
  'Blood Pressure & Heart',
  'Thyroid & Hormones',
  'Vitamins & Supplements',
  'First Aid & Topicals'
];

const MEDICINES = [
  { id: 'med-1', brandName: 'Crocin 500', genericName: 'Paracetamol', strength: '500 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'GlaxoSmithKline Pharmaceuticals', description: 'Analgesic and antipyretic for mild-to-moderate fever, headache, body aches and minor pains.', alternatives: ['med-2', 'med-3', 'med-4'] },
  { id: 'med-2', brandName: 'Dolo 650', genericName: 'Paracetamol', strength: '650 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Micro Labs Ltd', description: 'Higher-strength paracetamol formulation for high fever and acute musculoskeletal pain.', alternatives: ['med-1', 'med-3', 'med-4'] },
  { id: 'med-3', brandName: 'Calpol 500', genericName: 'Paracetamol', strength: '500 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'GlaxoSmithKline Pharmaceuticals', description: 'Gentle on stomach antipyretic formulation for temperature reduction and fever.', alternatives: ['med-1', 'med-2', 'med-4'] },
  { id: 'med-4', brandName: 'Pacimol 500', genericName: 'Paracetamol', strength: '500 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Ipca Laboratories', description: 'Cost-effective generic substitute for common cold fever and headache relief.', alternatives: ['med-1', 'med-2', 'med-3'] },
  { id: 'med-5', brandName: 'Combiflam', genericName: 'Ibuprofen + Paracetamol', strength: '400 mg + 325 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Sanofi India Ltd', description: 'Dual-action combination for inflammatory pain relief, sprains, dental pain and fever.', alternatives: ['med-6', 'med-7'] },
  { id: 'med-6', brandName: 'Brufen 400', genericName: 'Ibuprofen', strength: '400 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Abbott Healthcare', description: 'Non-steroidal anti-inflammatory drug (NSAID) for swelling, joint arthritis and pain.', alternatives: ['med-5'] },
  { id: 'med-7', brandName: 'Voveran 50', genericName: 'Diclofenac Sodium', strength: '50 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Novartis India', description: 'Prescription anti-inflammatory medication for acute arthritic flare-ups and back pain.', alternatives: [] },
  { id: 'med-8', brandName: 'Meftal Spas', genericName: 'Mefenamic Acid + Dicyclomine', strength: '250 mg + 10 mg', category: 'Pain & Fever', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Blue Cross Laboratories', description: 'Antispasmodic for relief of abdominal cramps and menstrual colic pain.', alternatives: [] },

  { id: 'med-9', brandName: 'Augmentin 625 Duo', genericName: 'Amoxicillin + Clavulanic Acid', strength: '500 mg + 125 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'GlaxoSmithKline Pharmaceuticals', description: 'Broad-spectrum beta-lactamase resistant antibiotic for respiratory, skin and ENT infections.', alternatives: ['med-10', 'med-11'] },
  { id: 'med-10', brandName: 'Moxikind-CV 625', genericName: 'Amoxicillin + Clavulanic Acid', strength: '500 mg + 125 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Mankind Pharma', description: 'Therapeutically equivalent branded generic alternative to Augmentin 625.', alternatives: ['med-9', 'med-11'] },
  { id: 'med-11', brandName: 'Clavam 625', genericName: 'Amoxicillin + Clavulanic Acid', strength: '500 mg + 125 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Alkem Laboratories', description: 'Alternative antibiotic for sinus, throat and bacterial bronchitis.', alternatives: ['med-9', 'med-10'] },
  { id: 'med-12', brandName: 'Azithral 500', genericName: 'Azithromycin', strength: '500 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Alembic Pharmaceuticals', description: 'Macrolide antibiotic course for upper and lower respiratory tract infections.', alternatives: ['med-13'] },
  { id: 'med-13', brandName: 'Azee 500', genericName: 'Azithromycin', strength: '500 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Cipla Ltd', description: 'Generic alternative for throat infections, pneumonia and ear infections.', alternatives: ['med-12'] },
  { id: 'med-14', brandName: 'Ciplox 500', genericName: 'Ciprofloxacin', strength: '500 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Cipla Ltd', description: 'Fluoroquinolone antibiotic for bacterial urinary tract and gastrointestinal infections.', alternatives: ['med-15'] },
  { id: 'med-15', brandName: 'Cifran 500', genericName: 'Ciprofloxacin', strength: '500 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Sun Pharma', description: 'Direct substitute for bacterial diarrhoea and urinary tract infections.', alternatives: ['med-14'] },
  { id: 'med-16', brandName: 'Taxim-O 200', genericName: 'Cefixime', strength: '200 mg', category: 'Antibiotics', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Alkem Laboratories', description: '3rd generation cephalosporin antibiotic for typhoid and throat infections.', alternatives: [] },
  { id: 'med-17', brandName: 'Doxt-SL', genericName: 'Doxycycline + Lactic Acid Bacillus', strength: '100 mg + 5 Billion Spores', category: 'Antibiotics', dosageForm: 'Capsule', rxRequired: true, manufacturer: 'Dr. Reddy’s Laboratories', description: 'Antibiotic fortified with probiotic spores for acne vulgaris and respiratory infections.', alternatives: [] },

  { id: 'med-18', brandName: 'Pantop 40', genericName: 'Pantoprazole', strength: '40 mg', category: 'Acidity & Stomach', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Aristo Pharmaceuticals', description: 'Proton pump inhibitor (PPI) for GERD, acid reflux, heartburn and ulcer prophylaxis.', alternatives: ['med-19', 'med-20'] },
  { id: 'med-19', brandName: 'Pan 40', genericName: 'Pantoprazole', strength: '40 mg', category: 'Acidity & Stomach', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Alkem Laboratories', description: 'Equivalent pantoprazole brand for morning acidity and gastric relief.', alternatives: ['med-18', 'med-20'] },
  { id: 'med-20', brandName: 'Pantocid 40', genericName: 'Pantoprazole', strength: '40 mg', category: 'Acidity & Stomach', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Sun Pharma', description: 'PPI brand for relief from hyperacidity and stomach lining irritation.', alternatives: ['med-18', 'med-19'] },
  { id: 'med-21', brandName: 'Omez 20', genericName: 'Omeprazole', strength: '20 mg', category: 'Acidity & Stomach', dosageForm: 'Capsule', rxRequired: false, manufacturer: 'Dr. Reddy’s Laboratories', description: 'Fast-acting gastric capsule for relief from burning sensation and acid gas.', alternatives: ['med-18', 'med-22'] },
  { id: 'med-22', brandName: 'Razo 20', genericName: 'Rabeprazole', strength: '20 mg', category: 'Acidity & Stomach', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Dr. Reddy’s Laboratories', description: 'Rapid onset acid reducer for acid reflux and ulcer healing.', alternatives: ['med-21'] },
  { id: 'med-23', brandName: 'Digene Gel Mint', genericName: 'Magnesium + Aluminium Hydroxide + Simethicone', strength: '200 ml', category: 'Acidity & Stomach', dosageForm: 'Syrup / Suspension', rxRequired: false, manufacturer: 'Abbott Healthcare', description: 'Soothing antacid liquid for relief from heartburn, indigestion and gas.', alternatives: ['med-24'] },
  { id: 'med-24', brandName: 'Gelusil MPS Liquid', genericName: 'Aluminium Hydroxide + Dimethicone + Magnesium', strength: '200 ml', category: 'Acidity & Stomach', dosageForm: 'Syrup / Suspension', rxRequired: false, manufacturer: 'Pfizer India', description: 'Non-systemic antacid syrup for immediate neutralization of gastric acid.', alternatives: ['med-23'] },
  { id: 'med-25', brandName: 'Ondem 4', genericName: 'Ondansetron', strength: '4 mg', category: 'Acidity & Stomach', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Alkem Laboratories', description: 'Antiemetic medicine to prevent nausea and vomiting.', alternatives: [] },

  { id: 'med-26', brandName: 'Cetzine 10', genericName: 'Cetirizine', strength: '10 mg', category: 'Allergy & Respiratory', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Dr. Reddy’s Laboratories', description: 'Second-generation antihistamine for hay fever, runny nose, sneezing and hives.', alternatives: ['med-27'] },
  { id: 'med-27', brandName: 'Zyrtec 10', genericName: 'Cetirizine', strength: '10 mg', category: 'Allergy & Respiratory', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'GlaxoSmithKline Pharmaceuticals', description: 'Anti-allergy formulation for urticaria, itching and allergic conjunctivitis.', alternatives: ['med-26'] },
  { id: 'med-28', brandName: 'Allegra 120', genericName: 'Fexofenadine', strength: '120 mg', category: 'Allergy & Respiratory', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Sanofi India Ltd', description: 'Non-drowsy 24-hour antihistamine for seasonal allergies.', alternatives: ['med-29'] },
  { id: 'med-29', brandName: 'Fexova 120', genericName: 'Fexofenadine', strength: '120 mg', category: 'Allergy & Respiratory', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Ipca Laboratories', description: 'Economical non-sedating anti-allergy generic alternative.', alternatives: ['med-28'] },
  { id: 'med-30', brandName: 'Montair LC', genericName: 'Montelukast + Levocetirizine', strength: '10 mg + 5 mg', category: 'Allergy & Respiratory', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Cipla Ltd', description: 'Dual formulation for allergic rhinitis and asthma prophylaxis.', alternatives: ['med-31'] },
  { id: 'med-31', brandName: 'Monticope', genericName: 'Montelukast + Levocetirizine', strength: '10 mg + 5 mg', category: 'Allergy & Respiratory', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Mankind Pharma', description: 'Direct substitute for nocturnal asthma cough and dust allergies.', alternatives: ['med-30'] },
  { id: 'med-32', brandName: 'Asthalin Inhaler', genericName: 'Salbutamol', strength: '100 mcg (200 MDI)', category: 'Allergy & Respiratory', dosageForm: 'Inhaler', rxRequired: true, manufacturer: 'Cipla Ltd', description: 'Fast-acting bronchodilator rescue inhaler for asthma and bronchospasm.', alternatives: [] },
  { id: 'med-33', brandName: 'Ascoril LS Syrup', genericName: 'Levosalbutamol + Ambroxol + Guaifenesin', strength: '100 ml', category: 'Allergy & Respiratory', dosageForm: 'Syrup / Liquid', rxRequired: true, manufacturer: 'Glenmark Pharmaceuticals', description: 'Mucolytic and bronchodilator cough syrup for productive chesty cough.', alternatives: [] },

  { id: 'med-34', brandName: 'Glycomet 500', genericName: 'Metformin Hydrochloride', strength: '500 mg', category: 'Diabetes', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'USV Pvt Ltd', description: 'First-line agent for managing Type 2 Diabetes Mellitus.', alternatives: ['med-35'] },
  { id: 'med-35', brandName: 'Glucophage 500', genericName: 'Metformin Hydrochloride', strength: '500 mg', category: 'Diabetes', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Merck Healthcare', description: 'Metformin formulation for insulin sensitivity improvement.', alternatives: ['med-34'] },
  { id: 'med-36', brandName: 'Glycomet-GP 1', genericName: 'Metformin + Glimepiride', strength: '500 mg + 1 mg', category: 'Diabetes', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'USV Pvt Ltd', description: 'Combination therapy for blood glucose control.', alternatives: [] },
  { id: 'med-37', brandName: 'Amaryl 2', genericName: 'Glimepiride', strength: '2 mg', category: 'Diabetes', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Sanofi India Ltd', description: 'Sulfonylurea oral hypoglycemic for Type 2 diabetes.', alternatives: [] },
  { id: 'med-38', brandName: 'Januvia 100', genericName: 'Sitagliptin', strength: '100 mg', category: 'Diabetes', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'MSD Pharmaceuticals', description: 'DPP-4 inhibitor for blood sugar regulation.', alternatives: [] },

  { id: 'med-39', brandName: 'Amlong 5', genericName: 'Amlodipine', strength: '5 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Micro Labs Ltd', description: 'Calcium channel blocker to lower high blood pressure.', alternatives: ['med-40'] },
  { id: 'med-40', brandName: 'Stamlo 5', genericName: 'Amlodipine', strength: '5 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Dr. Reddy’s Laboratories', description: 'Widely prescribed amlodipine substitute for hypertension.', alternatives: ['med-39'] },
  { id: 'med-41', brandName: 'Telma 40', genericName: 'Telmisartan', strength: '40 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Glenmark Pharmaceuticals', description: 'Angiotensin receptor blocker (ARB) for 24-hr blood pressure control.', alternatives: ['med-42'] },
  { id: 'med-42', brandName: 'Telmikind 40', genericName: 'Telmisartan', strength: '40 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Mankind Pharma', description: 'Generic alternative for daily hypertension maintenance.', alternatives: ['med-41'] },
  { id: 'med-43', brandName: 'Atorva 10', genericName: 'Atorvastatin', strength: '10 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Zydus Cadila', description: 'Statin to lower LDL cholesterol and triglycerides.', alternatives: ['med-44'] },
  { id: 'med-44', brandName: 'Storvas 10', genericName: 'Atorvastatin', strength: '10 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Sun Pharma', description: 'Bioequivalent atorvastatin brand for lipid management.', alternatives: ['med-43'] },
  { id: 'med-45', brandName: 'Ecosprin 75', genericName: 'Aspirin (Acetylsalicylic Acid)', strength: '75 mg', category: 'Blood Pressure & Heart', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'USV Pvt Ltd', description: 'Low-dose antiplatelet for cardiovascular prevention.', alternatives: [] },

  { id: 'med-46', brandName: 'Thyronorm 50', genericName: 'Thyroxine Sodium', strength: '50 mcg', category: 'Thyroid & Hormones', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'Abbott Healthcare', description: 'Synthetic thyroid hormone replacement for hypothyroidism.', alternatives: ['med-47'] },
  { id: 'med-47', brandName: 'Eltroxin 50', genericName: 'Thyroxine Sodium', strength: '50 mcg', category: 'Thyroid & Hormones', dosageForm: 'Tablet', rxRequired: true, manufacturer: 'GlaxoSmithKline Pharmaceuticals', description: 'Levothyroxine brand for daily thyroid management.', alternatives: ['med-46'] },

  { id: 'med-48', brandName: 'Shelcal 500', genericName: 'Calcium Carbonate + Vitamin D3', strength: '500 mg + 250 IU', category: 'Vitamins & Supplements', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Torrent Pharmaceuticals', description: 'Bone health supplement for calcium deficiency.', alternatives: ['med-49'] },
  { id: 'med-49', brandName: 'Cipcal 500', genericName: 'Calcium Carbonate + Vitamin D3', strength: '500 mg + 250 IU', category: 'Vitamins & Supplements', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Cipla Ltd', description: 'Equivalent calcium + D3 formulation for joint and dental support.', alternatives: ['med-48'] },
  { id: 'med-50', brandName: 'Zincovit', genericName: 'Multivitamins + Multiminerals + Zinc', strength: 'Single Strip (15 Tablets)', category: 'Vitamins & Supplements', dosageForm: 'Tablet', rxRequired: false, manufacturer: 'Apex Laboratories', description: 'Comprehensive nutritional immune booster with trace elements.', alternatives: [] },

  { id: 'med-51', brandName: 'Betadine 10% Ointment', genericName: 'Povidone Iodine', strength: '20 g Tube', category: 'First Aid & Topicals', dosageForm: 'Ointment / Gel', rxRequired: false, manufacturer: 'Win-Medicare', description: 'Antiseptic ointment for cuts, minor burns, abrasions and wounds.', alternatives: ['med-52'] },
  { id: 'med-52', brandName: 'Cipladine 5% Ointment', genericName: 'Povidone Iodine', strength: '20 g Tube', category: 'First Aid & Topicals', dosageForm: 'Ointment / Gel', rxRequired: false, manufacturer: 'Cipla Ltd', description: 'Topical broad spectrum antiseptic for first aid wound care.', alternatives: ['med-51'] }
];

module.exports = { LOCATIONS, CATEGORIES, MEDICINES };
