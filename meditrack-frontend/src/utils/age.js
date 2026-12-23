export function calculateAgeFromDob(dobValue) {
  if (!dobValue) return null;
  const raw = String(dobValue).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);

  let birthYear;
  let birthMonth;
  let birthDay;

  if (match) {
    birthYear = Number(match[1]);
    birthMonth = Number(match[2]);
    birthDay = Number(match[3]);
  } else {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    birthYear = parsed.getFullYear();
    birthMonth = parsed.getMonth() + 1;
    birthDay = parsed.getDate();
  }

  const today = new Date();
  let age = today.getFullYear() - birthYear;
  const monthDiff = today.getMonth() + 1 - birthMonth;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDay)) {
    age -= 1;
  }

  return age >= 0 ? age : null;
}

export function formatAgeLabel(dobValue) {
  const age = calculateAgeFromDob(dobValue);
  return age === null ? 'Not set' : `${age} yrs`;
}
