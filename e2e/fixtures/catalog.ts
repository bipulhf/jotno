/**
 * Synthetic fixture documents (fake names only) + the extraction the fake provider returns for each.
 * Rendered by scripts/make-fixtures.ts into e2e/fixtures/docs/ and e2e/fixtures/extractions/.
 */
import {
  type ExtractedMedicine,
  type ExtractedTest,
  type ExtractionResult,
  emptyExtraction,
} from '../../packages/ai/src/extraction/schema'

export type FixtureDoc = {
  name: string
  ext: 'jpg' | 'pdf' | 'png'
  style: 'printed' | 'handwritten' | 'blurry'
  /** HTML for each page (rendered at A5-ish 1240×1754 for jpg; A4 for pdf). */
  pages: string[]
  extraction: ExtractionResult | null
}

const med = (m: Partial<ExtractedMedicine> & Pick<ExtractedMedicine, 'rawText'>): ExtractedMedicine => ({
  brand: null,
  genericGuess: null,
  strength: null,
  form: 'tablet',
  dosePattern: null,
  timing: null,
  durationText: null,
  durationDays: null,
  isContinuing: false,
  instructions: null,
  confidence: 0.95,
  ...m,
})

const test = (t: Partial<ExtractedTest> & Pick<ExtractedTest, 'rawName' | 'valueText'>): ExtractedTest => ({
  panel: null,
  valueNumber: Number.isFinite(Number(t.valueText.replace(/,/g, ''))) ? Number(t.valueText.replace(/,/g, '')) : null,
  unit: null,
  refRangeText: null,
  refLow: null,
  refHigh: null,
  flagText: null,
  confidence: 0.95,
  ...t,
})

const rxHeader = (doctor: string, deg: string, chamber: string) => `
  <header class="rxhead"><div><h1>${doctor}</h1><p>${deg}</p></div><div class="right"><p>${chamber}</p></div></header>`

const rxBody = (patient: string, date: string, left: string, right: string) => `
  <div class="patient"><span>Name: <b>${patient}</b></span><span>Date: ${date}</span></div>
  <div class="cols"><aside>${left}</aside><section><div class="rx">℞</div>${right}</section></div>`

const rxHandwrittenBn: ExtractionResult = {
  ...emptyExtraction('prescription'),
  documentTypeConfidence: 0.97,
  languages: ['bn', 'en'],
  documentDate: '2026-11-05',
  documentDateRaw: '০৫/১১/২৬',
  patient: { name: 'Bipul Hasan', ageText: '34 y', sex: 'male' },
  doctor: {
    name: 'Dr. Abdur Rahman',
    qualifications: 'MBBS, FCPS (Medicine)',
    specialty: 'Medicine',
    chamber: 'Green Life Hospital, Dhanmondi',
    phone: null,
  },
  facility: { name: 'Green Life Hospital', kind: 'hospital', address: 'Dhanmondi, Dhaka' },
  complaints: ['জ্বর ৩ দিন', 'গলা ব্যথা'],
  diagnoses: ['Acute pharyngitis'],
  medicines: [
    med({
      rawText: 'Tab. Seclo 20 mg ১+০+১ খাবারের আগে — ১৪ দিন',
      brand: 'Seclo',
      genericGuess: 'Omeprazole',
      strength: '20 mg',
      form: 'capsule',
      dosePattern: '1+0+1',
      timing: 'before_meal',
      durationText: '১৪ দিন',
      durationDays: 14,
      confidence: 0.93,
    }),
    med({
      rawText: 'Tab. Napa 500 mg ১+১+১ খাবারের পরে — ৫ দিন',
      brand: 'Napa',
      genericGuess: 'Paracetamol',
      strength: '500 mg',
      dosePattern: '1+1+1',
      timing: 'after_meal',
      durationText: '৫ দিন',
      durationDays: 5,
      confidence: 0.9,
    }),
    med({
      rawText: 'Tab. Fexo 120 ০+০+১ — ৭ দিন',
      brand: 'Fexo',
      genericGuess: null,
      strength: '120 mg',
      dosePattern: '0+0+1',
      timing: 'none',
      durationText: '৭ দিন',
      durationDays: 7,
      confidence: 0.68,
    }),
    med({
      rawText: 'Tab. Xyzolin 10 ০+০+১ — চলবে',
      brand: 'Xyzolin',
      genericGuess: null,
      strength: '10 mg',
      dosePattern: '0+0+1',
      timing: 'bedtime',
      durationText: 'চলবে',
      durationDays: null,
      isContinuing: true,
      confidence: 0.52,
    }),
  ],
  advisedTests: ['CBC'],
  followUp: { text: '৭ দিন পর আসবেন', afterDays: 7, date: null },
  fieldConfidence: [
    { path: 'documentDate', confidence: 0.62 },
    { path: 'doctor.name', confidence: 0.91 },
    { path: 'patient.name', confidence: 0.8 },
  ],
  unreadable: ['one line under the diagnosis'],
}

const rxPrinted: ExtractionResult = {
  ...emptyExtraction('prescription'),
  documentTypeConfidence: 0.99,
  languages: ['en', 'bn'],
  documentDate: '2026-10-20',
  documentDateRaw: '20-10-2026',
  patient: { name: 'Abdul Karim', ageText: '66 years', sex: 'male' },
  doctor: {
    name: 'Prof. Dr. Farhana Ahmed',
    qualifications: 'MBBS, MD (Cardiology)',
    specialty: 'Cardiology',
    chamber: 'Labaid Cardiac Hospital',
    phone: '01700-111222',
  },
  facility: { name: 'Labaid Cardiac Hospital', kind: 'hospital', address: 'Dhanmondi, Dhaka' },
  complaints: ['Chest discomfort on exertion'],
  diagnoses: ['Hypertension', 'Stable angina'],
  medicines: [
    med({
      rawText: 'Tab. Osartil 50 mg 1+0+0 (continue)',
      brand: 'Osartil',
      genericGuess: 'Losartan Potassium',
      strength: '50 mg',
      dosePattern: '1+0+0',
      timing: 'after_meal',
      durationText: 'continue',
      isContinuing: true,
      confidence: 0.98,
    }),
    med({
      rawText: 'Tab. Ecosprin 75 mg 0+1+0 after meal (continue)',
      brand: 'Ecosprin',
      genericGuess: 'Aspirin',
      strength: '75 mg',
      dosePattern: '0+1+0',
      timing: 'after_meal',
      durationText: 'continue',
      isContinuing: true,
      confidence: 0.97,
    }),
    med({
      rawText: 'Tab. Camlodin 5 mg 0+0+1 — 1 month',
      brand: 'Camlodin',
      genericGuess: 'Amlodipine',
      strength: '5 mg',
      dosePattern: '0+0+1',
      timing: 'none',
      durationText: '1 month',
      durationDays: 30,
      confidence: 0.96,
    }),
  ],
  advisedTests: ['Lipid profile', 'ECG'],
  followUp: { text: '১ মাস পর দেখা করবেন', afterDays: 30, date: null },
  fieldConfidence: [{ path: 'documentDate', confidence: 0.98 }],
}

const rxSevenDays: ExtractionResult = {
  ...emptyExtraction('prescription'),
  documentTypeConfidence: 0.98,
  languages: ['en', 'bn'],
  documentDate: '2026-11-09',
  documentDateRaw: '09/11/2026',
  patient: { name: 'Abdul Karim', ageText: '66 y', sex: 'male' },
  doctor: {
    name: 'Dr. Mahmudul Hasan',
    qualifications: 'MBBS, FCPS (Medicine)',
    specialty: 'Medicine',
    chamber: 'Popular Medical College Hospital',
    phone: null,
  },
  facility: { name: 'Popular Medical College Hospital', kind: 'hospital', address: 'Dhanmondi, Dhaka' },
  complaints: ['Burning urination'],
  diagnoses: ['UTI'],
  medicines: [
    med({
      rawText: 'Tab. Ciprocin 500 mg 1+0+1 after meal — 7 days',
      brand: 'Ciprocin',
      genericGuess: 'Ciprofloxacin',
      strength: '500 mg',
      dosePattern: '1+0+1',
      timing: 'after_meal',
      durationText: '7 days',
      durationDays: 7,
      confidence: 0.97,
    }),
  ],
  followUp: { text: '১ মাস পর আসবেন', afterDays: 30, date: null },
  fieldConfidence: [{ path: 'documentDate', confidence: 0.97 }],
}

const rxPenicillin: ExtractionResult = {
  ...emptyExtraction('prescription'),
  documentTypeConfidence: 0.97,
  languages: ['en'],
  documentDate: '2026-11-01',
  documentDateRaw: '01.11.2026',
  patient: { name: 'Rahima Begum', ageText: '64 y', sex: 'female' },
  doctor: {
    name: 'Dr. Nasrin Sultana',
    qualifications: 'MBBS, DLO',
    specialty: 'ENT',
    chamber: 'Ibn Sina Diagnostic, Dhanmondi',
    phone: null,
  },
  facility: { name: 'Ibn Sina Diagnostic', kind: 'diagnostic', address: 'Dhanmondi, Dhaka' },
  complaints: ['Throat pain', 'Fever'],
  diagnoses: ['Tonsillitis'],
  medicines: [
    med({
      rawText: 'Cap. Moxacil 500 mg 1+1+1 — 7 days',
      brand: 'Moxacil',
      genericGuess: 'Amoxicillin',
      strength: '500 mg',
      form: 'capsule',
      dosePattern: '1+1+1',
      timing: 'after_meal',
      durationText: '7 days',
      durationDays: 7,
      confidence: 0.95,
    }),
    med({
      rawText: 'Tab. Ace 500 mg 1+1+1 if fever',
      brand: 'Ace',
      genericGuess: 'Paracetamol',
      strength: '500 mg',
      dosePattern: '1+1+1',
      timing: 'after_meal',
      durationText: '3 days',
      durationDays: 3,
      instructions: 'if fever',
      confidence: 0.94,
    }),
  ],
  fieldConfidence: [{ path: 'documentDate', confidence: 0.95 }],
}

const rxMismatch: ExtractionResult = {
  ...rxPenicillin,
  medicines: [
    med({
      rawText: 'Tab. Napa 500 mg 1+1+1 — 3 days',
      brand: 'Napa',
      genericGuess: 'Paracetamol',
      strength: '500 mg',
      dosePattern: '1+1+1',
      timing: 'after_meal',
      durationText: '3 days',
      durationDays: 3,
      confidence: 0.96,
    }),
  ],
  diagnoses: ['Viral fever'],
}

const labDiabetes: ExtractionResult = {
  ...emptyExtraction('test_report'),
  documentTypeConfidence: 0.99,
  languages: ['en'],
  documentDate: '2026-11-03',
  documentDateRaw: '03/11/2026',
  patient: { name: 'Bipul Hasan', ageText: '34 Y', sex: 'male' },
  doctor: { name: 'Dr. Abdur Rahman', qualifications: null, specialty: null, chamber: null, phone: null },
  facility: { name: 'Popular Diagnostic Centre', kind: 'diagnostic', address: 'Dhanmondi, Dhaka' },
  tests: [
    test({
      panel: 'Diabetes',
      rawName: 'HbA1c',
      valueText: '7.8',
      unit: '%',
      refRangeText: '4.0 - 6.0',
      refLow: 4,
      refHigh: 6,
      flagText: 'H',
    }),
    test({
      panel: 'Diabetes',
      rawName: 'Fasting Blood Sugar',
      valueText: '146',
      unit: 'mg/dl',
      refRangeText: '70 - 110',
      refLow: 70,
      refHigh: 110,
      flagText: 'H',
      confidence: 0.92,
    }),
    test({
      panel: 'RFT',
      rawName: 'S. Creatinine',
      valueText: '1.1',
      unit: 'mg/dL',
      refRangeText: '0.7 - 1.4',
      refLow: 0.7,
      refHigh: 1.4,
      flagText: null,
    }),
    test({
      panel: 'Urine R/E',
      rawName: 'Urine Sugar',
      valueText: 'Nil',
      valueNumber: null,
      unit: null,
      refRangeText: 'Nil',
      confidence: 0.7,
    }),
  ],
  fieldConfidence: [{ path: 'documentDate', confidence: 0.99 }],
}

const labCbc: ExtractionResult = {
  ...emptyExtraction('test_report'),
  documentTypeConfidence: 0.99,
  languages: ['en'],
  documentDate: '2026-10-28',
  documentDateRaw: '28-Oct-2026',
  patient: { name: 'Nusrat Jahan', ageText: '31 Y', sex: 'female' },
  facility: { name: 'Ibn Sina Diagnostic', kind: 'diagnostic', address: 'Dhanmondi, Dhaka' },
  tests: [
    test({
      panel: 'CBC',
      rawName: 'Haemoglobin',
      valueText: '11.2',
      unit: 'g/dL',
      refRangeText: '12 - 15',
      refLow: 12,
      refHigh: 15,
      flagText: 'L',
    }),
    test({
      panel: 'CBC',
      rawName: 'TC',
      valueText: '9,800',
      unit: '/cumm',
      refRangeText: '4000 - 11000',
      refLow: 4000,
      refHigh: 11000,
    }),
    test({ panel: 'CBC', rawName: 'N', valueText: '72', unit: '%', refRangeText: '40 - 75', refLow: 40, refHigh: 75 }),
    test({ panel: 'CBC', rawName: 'L', valueText: '22', unit: '%', refRangeText: '20 - 45', refLow: 20, refHigh: 45 }),
    test({ panel: 'CBC', rawName: 'E', valueText: '4', unit: '%', refRangeText: '1 - 6', refLow: 1, refHigh: 6 }),
    test({
      panel: 'CBC',
      rawName: 'Platelet Count',
      valueText: '2.5',
      unit: 'lakh/cumm',
      refRangeText: '1.5 - 4.0 lakh',
      refLow: 1.5,
      refHigh: 4,
      confidence: 0.72,
    }),
    test({
      panel: 'CBC',
      rawName: 'ESR',
      valueText: '28',
      unit: 'mm/1st hr',
      refRangeText: '0 - 20',
      refLow: 0,
      refHigh: 20,
      flagText: 'H',
    }),
  ],
  fieldConfidence: [{ path: 'documentDate', confidence: 0.96 }],
}

const labEcg: ExtractionResult = {
  ...emptyExtraction('test_report'),
  documentTypeConfidence: 0.95,
  languages: ['en'],
  documentDate: '2026-09-14',
  documentDateRaw: '14/09/2026',
  patient: { name: 'Abdul Karim', ageText: '66 Y', sex: 'male' },
  facility: { name: 'Labaid Cardiac Hospital', kind: 'hospital', address: 'Dhanmondi, Dhaka' },
  imaging: [
    {
      modality: 'ECG',
      findings: 'Rate 78/min, regular rhythm. Normal axis. No ST-T changes.',
      impression: 'Normal sinus rhythm',
    },
  ],
  fieldConfidence: [{ path: 'documentDate', confidence: 0.94 }],
}

const billPopular: ExtractionResult = {
  ...emptyExtraction('bill'),
  documentTypeConfidence: 0.98,
  languages: ['en'],
  documentDate: '2026-11-03',
  documentDateRaw: '03/11/2026',
  patient: { name: 'Bipul Hasan', ageText: null, sex: null },
  facility: { name: 'Popular Diagnostic Centre', kind: 'diagnostic', address: 'Dhanmondi, Dhaka' },
  bill: {
    vendor: 'Popular Diagnostic Centre',
    billDate: '2026-11-03',
    items: [
      { description: 'HbA1c', amount: 1200, category: 'tests' },
      { description: 'Blood Sugar (Fasting)', amount: 250, category: 'tests' },
      { description: 'S. Creatinine', amount: 400, category: 'tests' },
      { description: 'Consultation fee', amount: 1000, category: 'consultation' },
    ],
    total: 2850,
    currency: 'BDT',
  },
  fieldConfidence: [{ path: 'bill.total', confidence: 0.97 }],
}

const otherDischarge: ExtractionResult = {
  ...emptyExtraction('other'),
  documentTypeConfidence: 0.9,
  languages: ['en'],
  documentDate: '2026-08-21',
  documentDateRaw: '21/08/2026',
  patient: { name: 'Rahima Begum', ageText: '64 Y', sex: 'female' },
  facility: { name: 'Square Hospital', kind: 'hospital', address: 'Panthapath, Dhaka' },
  diagnoses: ['Dengue fever (recovered)'],
  otherSummary:
    'Discharge summary: admitted 16 Aug 2026 with dengue fever, platelet nadir 45,000. Discharged in stable condition.',
  fieldConfidence: [{ path: 'documentDate', confidence: 0.9 }],
}

const lab3page: ExtractionResult = {
  ...labDiabetes,
  documentDate: '2026-11-02',
  tests: [
    ...labDiabetes.tests,
    test({
      panel: 'Lipid Profile',
      rawName: 'Total Cholesterol',
      valueText: '212',
      unit: 'mg/dL',
      refRangeText: '< 200',
      refLow: null,
      refHigh: 200,
      flagText: 'H',
    }),
    test({
      panel: 'Lipid Profile',
      rawName: 'TG',
      valueText: '180',
      unit: 'mg/dL',
      refRangeText: '< 150',
      refLow: null,
      refHigh: 150,
      flagText: 'H',
    }),
    test({
      panel: 'Thyroid',
      rawName: 'TSH',
      valueText: '2.4',
      unit: 'µIU/mL',
      refRangeText: '0.4 - 4.5',
      refLow: 0.4,
      refHigh: 4.5,
    }),
  ],
}

const printedRxPage =
  rxHeader(
    'Prof. Dr. Farhana Ahmed',
    'MBBS, MD (Cardiology)<br>Consultant Cardiologist',
    'Labaid Cardiac Hospital<br>House 1, Road 4, Dhanmondi',
  ) +
  rxBody(
    'Abdul Karim &nbsp; Age: 66 years',
    '20-10-2026',
    '<h3>C/C</h3><p>Chest discomfort on exertion</p><h3>Dx</h3><p>Hypertension<br>Stable angina</p><h3>Adv</h3><p>Lipid profile<br>ECG</p>',
    '<ol><li>Tab. Osartil 50 mg <b>1+0+0</b> — continue</li><li>Tab. Ecosprin 75 mg <b>0+1+0</b> after meal — continue</li><li>Tab. Camlodin 5 mg <b>0+0+1</b> — 1 month</li></ol><p class="fu">১ মাস পর দেখা করবেন</p>',
  )

const labTable = (rows: [string, string, string, string, string?][]) =>
  `<table><thead><tr><th>Test</th><th>Result</th><th>Unit</th><th>Reference range</th></tr></thead><tbody>${rows
    .map(([n, v, u, r, f]) => `<tr><td>${n}</td><td><b>${v}</b> ${f ?? ''}</td><td>${u}</td><td>${r}</td></tr>`)
    .join('')}</tbody></table>`

const labHeader = (lab: string, patient: string, date: string) =>
  `<header class="labhead"><h1>${lab}</h1><p>House 16, Road 2, Dhanmondi, Dhaka · Hotline 10636</p></header><div class="patient"><span>Patient: <b>${patient}</b></span><span>Date: ${date}</span></div>`

export const FIXTURES: FixtureDoc[] = [
  {
    name: 'rx-handwritten-bn-01',
    ext: 'jpg',
    style: 'handwritten',
    pages: [
      rxHeader('Dr. Abdur Rahman', 'MBBS, FCPS (Medicine)', 'Green Life Hospital, Dhanmondi') +
        rxBody(
          'Bipul Hasan &nbsp; 34 y',
          '০৫/১১/২৬',
          '<h3>C/C</h3><p>জ্বর ৩ দিন<br>গলা ব্যথা</p><h3>Dx</h3><p>Acute pharyngitis</p><h3>Adv</h3><p>CBC</p>',
          '<ol><li>Tab. Seclo 20 mg ১+০+১ খাবারের আগে — ১৪ দিন</li><li>Tab. Napa 500 ১+১+১ খাবারের পরে — ৫ দিন</li><li>Tab. Fexo 120 ০+০+১ — ৭ দিন</li><li>Tab. Xyzolin 10 ০+০+১ — চলবে</li></ol><p class="fu">৭ দিন পর আসবেন</p>',
        ),
    ],
    extraction: rxHandwrittenBn,
  },
  { name: 'rx-printed-01', ext: 'jpg', style: 'printed', pages: [printedRxPage], extraction: rxPrinted },
  { name: 'slow-rx-01', ext: 'jpg', style: 'printed', pages: [printedRxPage], extraction: rxPrinted },
  {
    name: 'rx-cipro-7days-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      rxHeader('Dr. Mahmudul Hasan', 'MBBS, FCPS (Medicine)', 'Popular Medical College Hospital') +
        rxBody(
          'Abdul Karim &nbsp; 66 y',
          '09/11/2026',
          '<h3>C/C</h3><p>Burning urination</p><h3>Dx</h3><p>UTI</p>',
          '<ol><li>Tab. Ciprocin 500 mg <b>1+0+1</b> after meal — 7 days</li></ol><p class="fu">১ মাস পর আসবেন</p>',
        ),
    ],
    extraction: rxSevenDays,
  },
  {
    name: 'rx-penicillin-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      rxHeader('Dr. Nasrin Sultana', 'MBBS, DLO (ENT)', 'Ibn Sina Diagnostic, Dhanmondi') +
        rxBody(
          'Rahima Begum &nbsp; 64 y',
          '01.11.2026',
          '<h3>C/C</h3><p>Throat pain, fever</p><h3>Dx</h3><p>Tonsillitis</p>',
          '<ol><li>Cap. Moxacil 500 mg 1+1+1 — 7 days</li><li>Tab. Ace 500 mg 1+1+1 if fever — 3 days</li></ol>',
        ),
    ],
    extraction: rxPenicillin,
  },
  {
    name: 'rx-name-mismatch-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      rxHeader('Dr. Nasrin Sultana', 'MBBS, DLO (ENT)', 'Ibn Sina Diagnostic, Dhanmondi') +
        rxBody(
          'Rahima Begum &nbsp; 64 y',
          '01.11.2026',
          '<h3>Dx</h3><p>Viral fever</p>',
          '<ol><li>Tab. Napa 500 mg 1+1+1 — 3 days</li></ol>',
        ),
    ],
    extraction: rxMismatch,
  },
  {
    name: 'lab-diabetes-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan · 34 Y · Male', '03/11/2026') +
        '<h2>Biochemistry</h2>' +
        labTable([
          ['HbA1c', '7.8', '%', '4.0 - 6.0', 'H'],
          ['Fasting Blood Sugar', '146', 'mg/dl', '70 - 110', 'H'],
          ['S. Creatinine', '1.1', 'mg/dL', '0.7 - 1.4'],
        ]) +
        '<h2>Urine R/E</h2>' +
        labTable([['Urine Sugar', 'Nil', '', 'Nil']]),
    ],
    extraction: labDiabetes,
  },
  {
    name: 'lab-cbc-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      labHeader('Ibn Sina Diagnostic &amp; Imaging Center', 'Nusrat Jahan · 31 Y · Female', '28-Oct-2026') +
        '<h2>Complete Blood Count (CBC)</h2>' +
        labTable([
          ['Haemoglobin', '11.2', 'g/dL', '12 - 15', 'L'],
          ['Total Count (TC)', '9,800', '/cumm', '4000 - 11000'],
          ['Neutrophil (N)', '72', '%', '40 - 75'],
          ['Lymphocyte (L)', '22', '%', '20 - 45'],
          ['Eosinophil (E)', '4', '%', '1 - 6'],
          ['Platelet Count', '2.5', 'lakh/cumm', '1.5 - 4.0 lakh'],
          ['ESR', '28', 'mm/1st hr', '0 - 20', 'H'],
        ]),
    ],
    extraction: labCbc,
  },
  {
    name: 'lab-ecg-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      labHeader('Labaid Cardiac Hospital', 'Abdul Karim · 66 Y · Male', '14/09/2026') +
        '<h2>ECG report</h2><p>Rate 78/min, regular rhythm. Normal axis. No ST-T changes.</p><h3>Impression</h3><p><b>Normal sinus rhythm</b></p><svg width="900" height="160"><polyline fill="none" stroke="#333" stroke-width="3" points="0,80 80,80 100,40 120,120 140,80 260,80 280,40 300,120 320,80 440,80 460,40 480,120 500,80 620,80 640,40 660,120 680,80 900,80"/></svg>',
    ],
    extraction: labEcg,
  },
  {
    name: 'bill-popular-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan', '03/11/2026') +
        '<h2>Money receipt</h2>' +
        '<table><thead><tr><th>Item</th><th>Amount (Tk)</th></tr></thead><tbody><tr><td>HbA1c</td><td>1,200</td></tr><tr><td>Blood Sugar (Fasting)</td><td>250</td></tr><tr><td>S. Creatinine</td><td>400</td></tr><tr><td>Consultation fee</td><td>1,000</td></tr><tr><td><b>Total</b></td><td><b>2,850</b></td></tr></tbody></table>',
    ],
    extraction: billPopular,
  },
  {
    name: 'other-discharge-01',
    ext: 'jpg',
    style: 'printed',
    pages: [
      labHeader('Square Hospitals Ltd.', 'Rahima Begum · 64 Y · Female', '21/08/2026') +
        '<h2>Discharge summary</h2><p>Admitted on 16 Aug 2026 with high fever and body ache. NS1 positive. Platelet nadir 45,000/cumm. Managed conservatively with IV fluids.</p><p>Discharged in stable condition.</p>',
    ],
    extraction: otherDischarge,
  },
  {
    name: 'fail-blurry-01',
    ext: 'jpg',
    style: 'blurry',
    pages: [rxHeader('Dr. ??????', '', '') + rxBody('????', '??', '<p>????</p>', '<ol><li>?????? ??? ???</li></ol>')],
    extraction: null,
  },
  {
    name: 'lab-3page',
    ext: 'pdf',
    style: 'printed',
    pages: [
      labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan · 34 Y · Male', '02/11/2026') +
        '<h2>Biochemistry</h2>' +
        labTable([
          ['HbA1c', '7.8', '%', '4.0 - 6.0', 'H'],
          ['Fasting Blood Sugar', '146', 'mg/dl', '70 - 110', 'H'],
          ['S. Creatinine', '1.1', 'mg/dL', '0.7 - 1.4'],
        ]) +
        '<p class="pg">Page 1 of 3</p>',
      labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan · 34 Y · Male', '02/11/2026') +
        '<h2>Lipid profile</h2>' +
        labTable([
          ['Total Cholesterol', '212', 'mg/dL', '< 200', 'H'],
          ['TG', '180', 'mg/dL', '< 150', 'H'],
        ]) +
        '<p class="pg">Page 2 of 3</p>',
      labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan · 34 Y · Male', '02/11/2026') +
        '<h2>Thyroid</h2>' +
        labTable([['TSH', '2.4', 'µIU/mL', '0.4 - 4.5']]) +
        '<p class="pg">Page 3 of 3</p>',
    ],
    extraction: lab3page,
  },
  {
    name: 'lab-10page',
    ext: 'pdf',
    style: 'printed',
    pages: Array.from(
      { length: 10 },
      (_, i) =>
        `${labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan · 34 Y · Male', '02/11/2026')}<h2>Annual check-up</h2>${labTable([['HbA1c', '7.8', '%', '4.0 - 6.0', 'H']])}<p class="pg">Page ${i + 1} of 10</p>`,
    ),
    extraction: lab3page,
  },
  // Camera / multi-select photos (names unknown to the fake extractor → generic low-confidence result)
  { name: 'page-a', ext: 'jpg', style: 'printed', pages: [printedRxPage], extraction: null },
  {
    name: 'page-b',
    ext: 'jpg',
    style: 'printed',
    pages: [
      `${labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan', '03/11/2026')}<h2>Page two</h2><p>Continued.</p>`,
    ],
    extraction: null,
  },
  { name: 'photo-1', ext: 'jpg', style: 'printed', pages: [printedRxPage], extraction: null },
  {
    name: 'photo-2',
    ext: 'jpg',
    style: 'printed',
    pages: [
      `${labHeader('Ibn Sina Diagnostic', 'Nusrat Jahan', '28-Oct-2026')}${labTable([['Haemoglobin', '11.2', 'g/dL', '12 - 15', 'L']])}`,
    ],
    extraction: null,
  },
  {
    name: 'photo-3',
    ext: 'jpg',
    style: 'printed',
    pages: [
      `${labHeader('Popular Diagnostic Centre Ltd.', 'Bipul Hasan', '03/11/2026')}<h2>Money receipt</h2><p>Total 2,850</p>`,
    ],
    extraction: null,
  },
]
