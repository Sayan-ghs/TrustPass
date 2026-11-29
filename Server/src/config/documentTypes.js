// FEATURE: Single source of truth for TrustPass document type slugs, labels, and multilingual OCR keywords.

export const DOCUMENT_TYPES = [
  { slug: 'aadhaar', label: 'Aadhaar Card' },
  { slug: 'pan', label: 'PAN Card' },
  { slug: 'passport', label: 'Passport' },
  { slug: 'driving_license', label: 'Driving Licence' },
  { slug: 'marksheet_10', label: 'Class 10 Marksheet' },
  { slug: 'marksheet_12', label: 'Class 12 Marksheet' },
  { slug: 'degree_certificate', label: 'Degree / Semester Transcript' },
  { slug: 'photo', label: 'Passport Photo' },
  { slug: 'domicile', label: 'Domicile Certificate' },
  { slug: 'bonafide', label: 'Bonafide Certificate' },
  { slug: 'medical', label: 'Medical Fitness Certificate' },
  { slug: 'ncc_certificate', label: 'NCC Certificate' },
  { slug: 'experience_certificate', label: 'Experience Certificate' },
  { slug: 'resume', label: 'Resume / CV' },
  { slug: 'admit_card', label: 'Admit Card' },
  { slug: 'call_letter', label: 'Call Letter / Offer Letter' },
  { slug: 'other', label: 'Other Document' }
];

export const DOCUMENT_TYPE_SLUGS = DOCUMENT_TYPES.map((d) => d.slug);

export const STANDARD_FALLBACK_CHECKLIST = [
  { type: 'aadhaar', mandatory: true, copies: 1, notes: 'Original + 1 photocopy', evidence: '', confidence: 'low' },
  { type: 'pan', mandatory: true, copies: 1, notes: 'Original + 1 photocopy', evidence: '', confidence: 'low' },
  { type: 'marksheet_10', mandatory: true, copies: 1, notes: 'Class 10 marksheet / certificate', evidence: '', confidence: 'low' },
  { type: 'marksheet_12', mandatory: true, copies: 1, notes: 'Class 12 marksheet / certificate', evidence: '', confidence: 'low' },
  { type: 'photo', mandatory: true, copies: 2, notes: 'Recent passport-size photographs', evidence: '', confidence: 'low' }
];

// Multilingual keyword rules (English, Hindi, Bengali) for deterministic OCR fallback.
export const MULTILINGUAL_KEYWORDS = {
  aadhaar: [
    'aadhaar', 'aadhar', 'uidai', 'aadhar no', 'आधार', 'आधार कार्ड', 'আধার', 'আধার কার্ড'
  ],
  pan: [
    'pan card', 'permanent account number', 'पैन', 'पैन कार्ड', 'প্যান', 'প্যান কার্ড'
  ],
  passport: [
    'passport', 'valid passport', 'visa', 'पासपोर्ट', 'পাসপোর্ট'
  ],
  driving_license: [
    'driving licence', 'driving license', 'driver license', 'ड्राइविंग लाइसेंस', 'ড্রাইভিং লাইসেন্স'
  ],
  marksheet_10: [
    '10th', 'class 10', 'class x', 'matric', 'matriculation', 'secondary school examination', 'ssc', 'madhyamik', '10वीं', 'दसवीं', 'মাধ্যমিক', 'দশম'
  ],
  marksheet_12: [
    '12th', '12th class', 'class 12', 'class xii', 'hsc', 'intermediate', 'higher secondary', '12वीं', 'बारहवीं', 'উচ্চ মাধ্যমিক', 'দ্বাদশ'
  ],
  degree_certificate: [
    'degree', 'provisional degree', 'graduation', 'b.tech', 'btech', 'transcript', 'all semesters', 'semester', 'provisional certificate', 'डिग्री', 'स्नातक', 'ডিগ্রি', 'স্নাতক'
  ],
  photo: [
    'photograph', 'photographs', 'passport size', 'passport photo', 'color photo', '51mm x 51mm', 'फोटो', 'पासपोर्ट फोटो', 'ফটো', 'ছবি'
  ],
  domicile: [
    'domicile', 'residence certificate', 'मूल निवास', 'निवास प्रमाण', 'ডোমিসাইল', 'বাসিন্দা'
  ],
  bonafide: [
    'bonafide', 'bona fide', 'principal/ head of the institution', 'बोनाफाइड', 'বোনাফাইড'
  ],
  medical: [
    'medical examination', 'medical check-up', 'fitness certificate', 'चिकित्सा', 'मेडिकल', 'মেডিকেল', 'স্বাস্থ্য'
  ],
  ncc_certificate: [
    'ncc', 'national cadet corps', 'एनसीसी', 'এনসিসি'
  ],
  experience_certificate: [
    'experience certificate', 'relieving letter', 'clearance certificate', 'work experience', 'अनुभव प्रमाण', 'অভিজ্ঞতা'
  ],
  resume: [
    'resume', 'curriculum vitae', 'bio-data', 'biodata', 'बायोडाटा', 'রেজুমে'
  ],
  admit_card: [
    'admit card', 'hall ticket', 'प्रवेश पत्र', 'অ্যাডমিট কার্ড'
  ],
  call_letter: [
    'call letter', 'call up letter', 'call up instructions', 'printout of application form', 'interview letter', 'appointment letter', 'कॉल लेटर', 'কল লেটার'
  ]
};
