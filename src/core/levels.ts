export const LEVELS = ['Intern', 'Fresher', 'Junior', 'Middle', 'Senior'] as const;
export type Level = (typeof LEVELS)[number];
