// Arabic wording by gender. The feminine text shows only when the profile says female;
// visitors, men and people who did not set a gender get the general form.
let female = false;

// Called by App on every render, before its pages render.
export const setWordingGender = gender => { female = gender === 'female'; };
export const isFemale = () => female;
export const w = (feminine, general) => (female ? feminine : general);
// Counted nouns: "درس واحد", "درسين", "3 دروس", "24 درس".
export const countAr = (n, one, two, few, many) => {
  const r = n % 100;
  return n === 1 ? one : n === 2 ? two : `${n} ${r >= 3 && r <= 10 ? few : many}`;
};
