import { Type } from '@google/genai';

export const CLINICAL_NOTE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subjective: {
      type: Type.STRING,
      description: 'Patient-reported symptoms and history',
    },
    objective: {
      type: Type.STRING,
      description: 'Documented vitals and examination findings',
    },
    assessment: {
      type: Type.STRING,
      description: 'Documented clinical assessment and diagnosis',
    },
    plan: {
      type: Type.STRING,
      description: 'Documented treatment and follow-up plan',
    },
  },
  required: [
    'subjective',
    'objective',
    'assessment',
    'plan',
  ],
};