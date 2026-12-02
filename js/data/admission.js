const DEPARTMENT_CODES = new Map([
  ['12101', 'Computer Science'],
  ['12106', 'Software Engineering'],
  ['12107', 'Cybersecurity'],
]);

export function parseAdmissionNumber(value) {
  const admissionNumber = String(value ?? '').trim();
  const match = admissionNumber.match(/^(\d{2})(12101|12106|12107)(\d{3})$/);
  if (!match) return null;

  return {
    admissionNumber,
    department: DEPARTMENT_CODES.get(match[2]),
    entryYear: 2000 + Number(match[1]),
  };
}
