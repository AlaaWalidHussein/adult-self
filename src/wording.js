// Arabic wording by gender. The feminine text shows only when the profile says female;
// visitors, men and people who did not set a gender get the general form.
let female = false;

// Called by App on every render, before its pages render.
export const setWordingGender = gender => { female = gender === 'female'; };
export const isFemale = () => female;
export const w = (feminine, general) => (female ? feminine : general);
